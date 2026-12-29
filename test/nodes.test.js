'use strict';
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { test } = require('node:test');
const { Posthare } = require('../dist/nodes/Posthare/Posthare.node.js');
const { toIds, toSchedule } = require('../dist/nodes/Posthare/helpers.js');
const { PosthareTrigger } = require('../dist/nodes/PosthareTrigger/PosthareTrigger.node.js');
const { verifySignature } = require('../dist/nodes/PosthareTrigger/signature.js');

/** A stand-in for the n8n execution context: records requests and gives prepared answers. */
function context(parameters, answers, { continueOnFail = false } = {}) {
	const calls = [];
	return {
		calls,
		getInputData: () => [{ json: {} }],
		getNodeParameter: (name, _i, fallback) => (name in parameters ? parameters[name] : fallback),
		getNode: () => ({ name: 'Posthare', type: 'posthare', typeVersion: 1, position: [0, 0], id: '1', parameters: {} }),
		getTimezone: () => 'Europe/Berlin',
		continueOnFail: () => continueOnFail,
		helpers: {
			async httpRequestWithAuthentication(_credential, request) {
				calls.push(request);
				const answer = answers.shift();
				if (answer instanceof Error) throw answer;
				return { data: answer };
			},
			returnJsonArray: (data) => (Array.isArray(data) ? data : [data]).map((json) => ({ json })),
			constructExecutionMetaData: (items, { itemData }) => items.map((item) => ({ ...item, pairedItem: itemData })),
		},
	};
}
const run = (ctx) => new Posthare().execute.call(ctx);

test('ids', () => {
	assert.deepEqual(toIds('12, 31,12'), [12, 31]);
	assert.deepEqual(toIds([12, '31']), [12, 31]);
	assert.deepEqual(toIds(''), []);
	assert.equal(toIds('12,abc'), null);
});

test('times', () => {
	assert.deepEqual(toSchedule('2027-06-11T09:00:00+02:00', 'UTC'), { scheduled_at: '2027-06-11T09:00:00+02:00' });
	assert.deepEqual(toSchedule('2027-06-11T09:00:00', 'Europe/Berlin'), {
		scheduled_local: '2027-06-11 09:00',
		scheduled_timezone: 'Europe/Berlin',
	});
	assert.equal(toSchedule('tomorrow', 'UTC'), null);
});

test('schedules a post in the time zone of the workflow', async () => {
	const ctx = context(
		{
			resource: 'post', operation: 'create', content: 'Hi', accountIds: [12], mediaIds: '5', when: 'schedule',
			scheduledAt: '2027-06-11T09:00:00',
			additionalFields: { idempotencyKey: 'key-1234567890abcd', platformOptions: '{"12":{"privacy":"public"}}' },
		},
		[{ id: 1, status: 'scheduled' }],
	);
	const [[item]] = await run(ctx);
	assert.equal(item.json.id, 1);
	assert.equal(ctx.calls[0].url, 'https://posthare.com/api/v1/posts');
	assert.equal(ctx.calls[0].headers['Idempotency-Key'], 'key-1234567890abcd');
	assert.deepEqual(ctx.calls[0].body, {
		content: 'Hi', account_ids: [12], media_ids: [5], scheduled_local: '2027-06-11 09:00',
		scheduled_timezone: 'Europe/Berlin', platform_options: { 12: { privacy: 'public' } },
	});
});

test('uses the next free posting time, and stops when there is none', async () => {
	const parameters = { resource: 'post', operation: 'create', content: 'Hi', accountIds: [12], when: 'queue' };
	const ctx = context(parameters, [{ slots: [{ scheduled_at: '2027-01-01T08:00:00Z' }] }, { id: 2 }]);
	await run(ctx);
	assert.equal(ctx.calls[1].body.scheduled_at, '2027-01-01T08:00:00Z');
	const empty = context(parameters, [{ slots: [] }]);
	await assert.rejects(run(empty), /no free posting time/);
	assert.equal(empty.calls.length, 1); // Never falls back to publishing now.
});

test('reads every page', async () => {
	const page = (n) => ({ posts: Array.from({ length: n }, (_, id) => ({ id })) });
	const ctx = context({ resource: 'post', operation: 'getAll', returnAll: true, filters: {} }, [page(100), page(3)]);
	const [items] = await run(ctx);
	assert.equal(items.length, 103);
	assert.equal(ctx.calls[1].qs.offset, 100);
});

test('continues on error only when asked', async () => {
	const parameters = { resource: 'post', operation: 'get', postId: 9 };
	await assert.rejects(run(context(parameters, [new Error('boom')])));
	const [[item]] = await run(context(parameters, [new Error('boom')], { continueOnFail: true }));
	assert.equal(item.json.error, 'boom');
});

test('trigger accepts only genuine events', async () => {
	const body = '{"id":"evt_1","type":"post.published"}';
	const time = Math.floor(Date.now() / 1000);
	const signature = `t=${time},v1=${createHmac('sha256', 's3cret').update(`${time}.${body}`).digest('hex')}`;
	assert.equal(verifySignature(body, signature, 's3cret', time + 400), false);
	const receive = (header) => {
		const sent = [];
		const response = { status: (code) => (sent.push(code), { send: () => {} }) };
		return new PosthareTrigger().webhook
			.call({
				getRequestObject: () => ({ rawBody: Buffer.from(body) }),
				getWorkflowStaticData: () => ({ secret: 's3cret' }),
				getHeaderData: () => ({ 'x-posthare-signature': header }),
				getResponseObject: () => response,
				getBodyData: () => JSON.parse(body),
				helpers: { returnJsonArray: (json) => [{ json }] },
			})
			.then((answer) => ({ answer, sent }));
	};
	assert.equal((await receive(signature)).answer.workflowData[0][0].json.id, 'evt_1');
	const refused = await receive(signature.replace(/.$/, (c) => (c === '0' ? '1' : '0')));
	assert.deepEqual(refused.sent, [401]);
	assert.equal(refused.answer.workflowData, undefined);
});

test('trigger creates and removes its webhook', async () => {
	const saved = {};
	const calls = [];
	const hooks = new PosthareTrigger().webhookMethods.default;
	const ctx = {
		getWorkflowStaticData: () => saved,
		getNodeWebhookUrl: () => 'https://n8n.example.com/webhook/1',
		getNodeParameter: () => ['post.failed'],
		logger: { warn() {} },
		helpers: {
			async httpRequestWithAuthentication(_c, request) {
				calls.push(`${request.method} ${request.url}`);
				return { data: request.method === 'POST' ? { id: 4, secret: 'abc' } : {} };
			},
		},
	};
	assert.equal(await hooks.checkExists.call(ctx), false);
	await hooks.create.call(ctx);
	assert.deepEqual(saved, { webhookId: 4, secret: 'abc' });
	await hooks.delete.call(ctx);
	assert.deepEqual(saved, {});
	assert.deepEqual(calls, ['POST https://posthare.com/api/v1/webhooks', 'DELETE https://posthare.com/api/v1/webhooks/4']);
});
