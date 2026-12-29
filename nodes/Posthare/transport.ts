import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
} from 'n8n-workflow';

const BASE_URL = 'https://posthare.com/api/v1';

/** Sends one authenticated request and returns the "data" part of the answer. */
export async function posthareRequest(
	this: IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions,
	method: IHttpRequestMethods,
	path: string,
	options: { body?: IDataObject | FormData; qs?: IDataObject; headers?: IDataObject } = {},
): Promise<IDataObject | IDataObject[]> {
	const request: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${path}`,
		headers: { Accept: 'application/json', ...options.headers },
	};
	if (options.qs) request.qs = options.qs;
	if (options.body) request.body = options.body;
	if (!(options.body instanceof FormData)) request.json = true;

	const response = (await this.helpers.httpRequestWithAuthentication.call(
		this,
		'posthareApi',
		request,
	)) as IDataObject;
	return response.data as IDataObject | IDataObject[];
}
