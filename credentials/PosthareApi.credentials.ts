import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class PosthareApi implements ICredentialType {
	name = 'posthareApi';

	displayName = 'Posthare API';

	icon: Icon = { light: 'file:posthare.svg', dark: 'file:posthare.dark.svg' };

	documentationUrl = 'https://github.com/posthare/n8n-nodes-posthare?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'e.g. pb_...',
			description:
				'Create a key in Posthare under Settings > API & MCP. Choose read and write access to publish posts.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://posthare.com/api/v1',
			url: '/me',
		},
	};
}
