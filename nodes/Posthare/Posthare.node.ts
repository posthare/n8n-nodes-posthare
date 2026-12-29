import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type ILoadOptionsFunctions,
	type INodeExecutionData,
	type INodePropertyOptions,
	type INodeType,
	type INodeTypeDescription,
	type JsonObject,
} from 'n8n-workflow';
import { properties } from './descriptions';
import { toIds, toSchedule } from './helpers';
import { posthareRequest } from './transport';

const PAGE_SIZE = 100;

async function createPost(this: IExecuteFunctions, i: number): Promise<IDataObject> {
	const accountIds = toIds(this.getNodeParameter('accountIds', i));
	if (!accountIds || accountIds.length === 0) {
		throw new NodeOperationError(this.getNode(), 'Choose at least one account', { itemIndex: i });
	}
	const mediaIds = toIds(this.getNodeParameter('mediaIds', i, ''));
	if (!mediaIds) {
		throw new NodeOperationError(this.getNode(), 'Media IDs must be numbers separated by commas', {
			itemIndex: i,
		});
	}
	const extra = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
	const body: IDataObject = {
		content: this.getNodeParameter('content', i, '') as string,
		account_ids: accountIds,
	};
	if (mediaIds.length) body.media_ids = mediaIds;

	const when = this.getNodeParameter('when', i) as string;
	if (when === 'schedule') {
		const schedule = toSchedule(
			String(this.getNodeParameter('scheduledAt', i)),
			this.getTimezone(),
		);
		if (!schedule) {
			throw new NodeOperationError(this.getNode(), 'The time could not be read', {
				itemIndex: i,
				description: 'Use a date and time such as 2027-06-11T09:00:00 or 2027-06-11T09:00:00+02:00',
			});
		}
		Object.assign(body, schedule);
	} else if (when === 'queue') {
		const queue = (await posthareRequest.call(this, 'GET', '/queue/next', {
			qs: { account_ids: accountIds.join(','), count: 1 },
		})) as IDataObject;
		const slot = ((queue.slots as IDataObject[]) ?? [])[0];
		if (!slot) {
			throw new NodeOperationError(this.getNode(), 'There is no free posting time', {
				itemIndex: i,
				description: 'Add weekly posting times in Posthare under Settings > Posting times',
			});
		}
		body.scheduled_at = slot.scheduled_at;
	}

	if (extra.shortenLinks !== undefined) body.shorten_links = extra.shortenLinks;
	if (extra.platformOptions) {
		let options: unknown = extra.platformOptions;
		if (typeof options === 'string') {
			try {
				options = JSON.parse(options);
			} catch {
				options = null;
			}
		}
		if (typeof options !== 'object' || options === null || Array.isArray(options)) {
			throw new NodeOperationError(this.getNode(), 'Platform Options must be a JSON object', {
				itemIndex: i,
				description: 'Use account IDs as keys, for example {"40": {"privacy": "public"}}',
			});
		}
		if (Object.keys(options).length) body.platform_options = options as IDataObject;
	}
	const headers = extra.idempotencyKey
		? { 'Idempotency-Key': extra.idempotencyKey as string }
		: undefined;
	return (await posthareRequest.call(this, 'POST', '/posts', { body, headers })) as IDataObject;
}

async function getPosts(this: IExecuteFunctions, i: number): Promise<IDataObject[]> {
	const returnAll = this.getNodeParameter('returnAll', i) as boolean;
	const max = returnAll ? Infinity : (this.getNodeParameter('limit', i) as number);
	const { status } = this.getNodeParameter('filters', i, {}) as IDataObject;
	const posts: IDataObject[] = [];
	while (posts.length < max) {
		const limit = Math.min(PAGE_SIZE, max - posts.length);
		const qs: IDataObject = { limit, offset: posts.length };
		if (status) qs.status = status;
		const page = (await posthareRequest.call(this, 'GET', '/posts', { qs })) as IDataObject;
		const rows = page.posts as IDataObject[];
		posts.push(...rows);
		if (rows.length < limit) break;
	}
	return posts;
}

async function uploadMedia(this: IExecuteFunctions, i: number): Promise<IDataObject> {
	const field = this.getNodeParameter('binaryPropertyName', i) as string;
	const binary = this.helpers.assertBinaryData(i, field);
	const buffer = await this.helpers.getBinaryDataBuffer(i, field);
	const form = new FormData();
	form.append(
		'file',
		new Blob([new Uint8Array(buffer)], { type: binary.mimeType }),
		binary.fileName ?? 'file',
	);
	return (await posthareRequest.call(this, 'POST', '/media', { body: form })) as IDataObject;
}

export class Posthare implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Posthare',
		name: 'posthare',
		icon: { light: 'file:posthare.svg', dark: 'file:posthare.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Schedule and publish social media posts',
		defaults: { name: 'Posthare' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'posthareApi', required: true }],
		properties,
	};

	methods = {
		loadOptions: {
			async getAccounts(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const accounts = (await posthareRequest.call(this, 'GET', '/accounts')) as IDataObject[];
				return accounts
					.filter((account) => account.can_publish === true)
					.map((account) => ({
						name: `${account.platform_name as string}: ${(account.name || account.username) as string}`,
						value: account.id as number,
					}));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const result: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				let data: IDataObject | IDataObject[];

				if (resource === 'account') {
					const accounts = (await posthareRequest.call(this, 'GET', '/accounts')) as IDataObject[];
					data = this.getNodeParameter('returnAll', i)
						? accounts
						: accounts.slice(0, this.getNodeParameter('limit', i) as number);
				} else if (resource === 'media') {
					data =
						operation === 'upload'
							? await uploadMedia.call(this, i)
							: await posthareRequest.call(this, 'POST', '/media/from-url', {
									body: { url: this.getNodeParameter('url', i) as string },
								});
				} else if (operation === 'create') {
					data = await createPost.call(this, i);
				} else if (operation === 'getAll') {
					data = await getPosts.call(this, i);
				} else {
					const id = this.getNodeParameter('postId', i) as number;
					data =
						operation === 'get'
							? await posthareRequest.call(this, 'GET', `/posts/${id}`)
							: await posthareRequest.call(this, 'POST', `/posts/${id}/${operation}`);
				}

				result.push(
					...this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(data), {
						itemData: { item: i },
					}),
				);
			} catch (error) {
				if (this.continueOnFail()) {
					result.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error, {
						itemIndex: i,
						description: error.description ?? undefined,
					});
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}
		return [result];
	}
}
