import {
	NodeConnectionTypes,
	type IDataObject,
	type IHookFunctions,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
} from 'n8n-workflow';
import { posthareRequest } from '../Posthare/transport';
import { verifySignature } from './signature';

export class PosthareTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Posthare Trigger',
		name: 'posthareTrigger',
		icon: { light: 'file:posthare.svg', dark: 'file:posthare.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when a post is published or fails',
		defaults: { name: 'Posthare Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'posthareApi', required: true }],
		webhooks: [
			{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook', rawBody: true },
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: ['post.published', 'post.partial', 'post.failed'],
				options: [
					{
						name: 'Post Failed',
						value: 'post.failed',
						description: 'The post failed on every account',
					},
					{
						name: 'Post Partly Published',
						value: 'post.partial',
						description: 'The post was published on some accounts and failed on others',
					},
					{
						name: 'Post Published',
						value: 'post.published',
						description: 'The post was published on every account',
					},
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const saved = this.getWorkflowStaticData('node');
				if (!saved.webhookId || !saved.secret) return false;
				const answer = (await posthareRequest.call(this, 'GET', '/webhooks')) as IDataObject;
				return ((answer.webhooks as IDataObject[]) ?? []).some(
					(hook) =>
						hook.id === saved.webhookId && hook.url === this.getNodeWebhookUrl('default'),
				);
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const hook = (await posthareRequest.call(this, 'POST', '/webhooks', {
					body: {
						url: this.getNodeWebhookUrl('default'),
						events: this.getNodeParameter('events') as string[],
					},
				})) as IDataObject;
				const saved = this.getWorkflowStaticData('node');
				saved.webhookId = hook.id;
				saved.secret = hook.secret;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const saved = this.getWorkflowStaticData('node');
				if (saved.webhookId) {
					try {
						await posthareRequest.call(this, 'DELETE', `/webhooks/${saved.webhookId as number}`);
					} catch (error) {
						this.logger.warn(
							`Posthare webhook ${saved.webhookId as number} could not be removed: ${(error as Error).message}`,
						);
						return false;
					}
				}
				delete saved.webhookId;
				delete saved.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const request = this.getRequestObject();
		const { secret } = this.getWorkflowStaticData('node');
		const header = this.getHeaderData()['x-posthare-signature'];
		const raw = request.rawBody ? request.rawBody.toString('utf8') : '';
		if (!verifySignature(raw, String(header ?? ''), String(secret ?? ''), Date.now() / 1000)) {
			this.getResponseObject().status(401).send('Signature does not match');
			return { noWebhookResponse: true };
		}
		return { workflowData: [this.helpers.returnJsonArray(this.getBodyData())] };
	}
}
