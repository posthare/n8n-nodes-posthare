# n8n-nodes-posthare

An n8n community node for [Posthare](https://posthare.com/?utm_source=github&utm_medium=repository&utm_campaign=posthare_global_launch_2026&utm_content=n8n-node). Schedule and publish social media posts to 15 networks from your n8n workflows, and start a workflow when a post is published or fails.

Networks: Instagram, TikTok, YouTube, LinkedIn (personal profiles), X, Facebook Pages, Threads, Pinterest, Bluesky, Google Business Profile, Telegram, Discord, Mastodon, Tumblr and WordPress.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Usage](#usage) · [Resources](#resources)

## Installation

On your own n8n server:

1. Open **Settings > Community nodes** and choose **Install**.
2. Enter `@posthare/n8n-nodes-posthare`, confirm and install.
3. Search for "Posthare" in the node list.

If your n8n has no Community nodes page, install it on the machine that runs n8n and restart n8n:

```bash
mkdir -p ~/.n8n/nodes && cd ~/.n8n/nodes
npm install @posthare/n8n-nodes-posthare
```

n8n Cloud only installs community nodes that n8n has verified, and this one is not verified yet. On n8n Cloud you can use the [ready templates](https://github.com/posthare/automation-templates), which need no community node.

## Credentials

1. Create a [Posthare account](https://posthare.com/signup) and connect your social accounts. The API is part of every plan, including the 7-day trial (a card is required).
2. In Posthare, open **Settings > API & MCP** and create a key. Choose **read and write** to publish; **read** is enough to list posts.
3. In n8n, create a **Posthare API** credential and paste the key. n8n tests it for you.

## Operations

**Posthare**

| Resource | Operation | |
|---|---|---|
| Post | Create | At a set time, at your next free posting time, or now |
| Post | Get | Status, link or failure reason for every account |
| Post | Get Many | Filter by status |
| Post | Cancel | A scheduled post |
| Post | Retry | Only the accounts that failed |
| Media | Upload | An image or video from a previous step |
| Media | Upload From URL | From a public link, video up to 1 GB |
| Account | Get Many | Connected accounts and their ids |

**Posthare Trigger** starts a workflow when a post is published, partly published or failed. It creates its webhook in Posthare when you activate the workflow, removes it when you deactivate it, and checks the signature of every event.

The Posthare node can also be used as a tool by n8n AI agents.

![A test workflow: list accounts, schedule, read, cancel, list cancelled posts](https://raw.githubusercontent.com/posthare/n8n-nodes-posthare/main/docs/node-test.png)

## Usage

- **Times.** A date without an offset, such as `2027-06-11T09:00:00`, is read in the time zone of the workflow. With an offset, such as `2027-06-11T09:00:00+02:00`, it is used as it is.
- **Next free posting time.** Set your weekly times in Posthare under **Settings > Posting times**. If there is no free time, the node stops with an error. It never publishes at once instead.
- **Media.** Upload first, then pass the returned `id` in **Media IDs**.
- **Options per network.** YouTube, TikTok and Pinterest need extra options. Put them in **Platform Options** with the account id as the key, for example `{"40": {"made_for_kids": false, "synthetic_media": false, "privacy": "public"}}`. See the [documentation](https://posthare.com/developers).
- **No double posts.** Set an **Idempotency Key** (16 to 128 characters) if your workflow may run twice for the same item.

## Compatibility

Tested with n8n 2.50.23 on Node.js 24 (credential test, list, schedule, read and cancel, and the answer to a wrong key and a wrong id). See the [changelog](CHANGELOG.md) for changes.

## Development

```bash
npm ci
npm run lint
npm test       # builds and runs the unit tests, no network access
npm run dev    # starts a local n8n with the node
```

## Resources

- [How to automate social media posting with n8n and Posthare](https://posthare.com/blog/automate-social-media-posting-with-n8n?utm_source=github&utm_medium=repository&utm_campaign=posthare_global_launch_2026&utm_content=n8n-node)
- [Posthare API documentation](https://posthare.com/developers)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Ready workflows](https://github.com/posthare/automation-templates)

Questions: support@posthare.com. Released under the [MIT licence](LICENSE).
