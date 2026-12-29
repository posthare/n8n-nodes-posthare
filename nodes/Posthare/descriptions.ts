import type { INodeProperties } from 'n8n-workflow';

const show = (resource: string, operation: string[], extra: Record<string, string[] | boolean[]> = {}) => ({
	show: { resource: [resource], operation, ...extra },
});

export const properties: INodeProperties[] = [
	{
		displayName: 'Resource',
		name: 'resource',
		type: 'options',
		noDataExpression: true,
		options: [
			{ name: 'Account', value: 'account' },
			{ name: 'Media', value: 'media' },
			{ name: 'Post', value: 'post' },
		],
		default: 'post',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['account'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many accounts',
				description: 'Retrieve a list of connected social accounts',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['media'] } },
		options: [
			{
				name: 'Upload',
				value: 'upload',
				action: 'Upload media',
				description: 'Upload an image or video from binary data (up to 50 MB)',
			},
			{
				name: 'Upload From URL',
				value: 'uploadFromUrl',
				action: 'Upload media from URL',
				description: 'Let Posthare download an image or video from a public link (video up to 1 GB)',
			},
		],
		default: 'uploadFromUrl',
	},
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['post'] } },
		options: [
			{
				name: 'Cancel',
				value: 'cancel',
				action: 'Cancel post',
				description: 'Cancel a scheduled post before it is published',
			},
			{
				name: 'Create',
				value: 'create',
				action: 'Create post',
				description: 'Publish a post now or schedule it',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get post',
				description: 'Retrieve a post and its result on each account',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many posts',
				description: 'Retrieve a list of posts',
			},
			{
				name: 'Retry',
				value: 'retry',
				action: 'Retry post',
				description: 'Retry only the accounts where the post failed',
			},
		],
		default: 'create',
	},

	// Media
	{
		displayName: 'URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. https://example.com/image.png',
		displayOptions: show('media', ['uploadFromUrl']),
		description: 'Public address of a JPG, PNG, WebP, MP4 or MOV file',
	},
	{
		displayName: 'Input Binary Field',
		name: 'binaryPropertyName',
		type: 'string',
		required: true,
		default: 'data',
		hint: 'The name of the input field that contains the file',
		displayOptions: show('media', ['upload']),
	},

	// Post: ID
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'number',
		typeOptions: { minValue: 1 },
		required: true,
		default: 1,
		displayOptions: show('post', ['cancel', 'get', 'retry']),
	},

	// Post: Create
	{
		displayName: 'Account Names or IDs',
		name: 'accountIds',
		type: 'multiOptions',
		typeOptions: { loadOptionsMethod: 'getAccounts' },
		required: true,
		default: [],
		displayOptions: show('post', ['create']),
		description:
			'Accounts to post to. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	{
		displayName: 'Text',
		name: 'content',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		displayOptions: show('post', ['create']),
		description: 'Text of the post. Can be empty when the post has media.',
	},
	{
		displayName: 'When',
		name: 'when',
		type: 'options',
		noDataExpression: true,
		options: [
			{ name: 'At a Set Time', value: 'schedule' },
			{ name: 'Next Free Posting Time', value: 'queue' },
			{ name: 'Now', value: 'now' },
		],
		default: 'schedule',
		displayOptions: show('post', ['create']),
		description: 'Whether to schedule the post, use your weekly posting times in Posthare, or publish right away',
	},
	{
		displayName: 'Time',
		name: 'scheduledAt',
		type: 'dateTime',
		required: true,
		default: '',
		displayOptions: show('post', ['create'], { when: ['schedule'] }),
		description: 'A time without an offset is read in the time zone of the workflow',
	},
	{
		displayName: 'Media IDs',
		name: 'mediaIds',
		type: 'string',
		default: '',
		placeholder: 'e.g. 901, 902',
		displayOptions: show('post', ['create']),
		description: 'IDs returned by the Media operations, separated by commas. Up to 10.',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('post', ['create']),
		options: [
			{
				displayName: 'Idempotency Key',
				name: 'idempotencyKey',
				type: 'string',
				default: '',
				description:
					'A unique value of 16 to 128 characters for this post. Sending the same key again returns the same post, so nothing is published twice.',
			},
			{
				displayName: 'Platform Options (JSON)',
				name: 'platformOptions',
				type: 'json',
				default: '{}',
				description:
					'Options per account ID, for example the YouTube privacy setting or a Pinterest board. See the <a href="https://posthare.com/developers#platform-rules">platform rules</a>.',
			},
			{
				displayName: 'Shorten Links',
				name: 'shortenLinks',
				type: 'boolean',
				default: false,
				description: 'Whether to shorten links in the text and count clicks',
			},
		],
	},

	// Lists
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		displayOptions: { show: { resource: ['post', 'account'], operation: ['getAll'] } },
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		displayOptions: {
			show: { resource: ['post', 'account'], operation: ['getAll'], returnAll: [false] },
		},
		description: 'Max number of results to return',
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('post', ['getAll']),
		options: [
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'scheduled',
				options: [
					{ name: 'Cancelled', value: 'cancelled' },
					{ name: 'Draft', value: 'draft' },
					{ name: 'Failed', value: 'failed' },
					{ name: 'Held', value: 'held' },
					{ name: 'Partial', value: 'partial' },
					{ name: 'Processing', value: 'processing' },
					{ name: 'Published', value: 'published' },
					{ name: 'Scheduled', value: 'scheduled' },
				],
			},
		],
	},
];
