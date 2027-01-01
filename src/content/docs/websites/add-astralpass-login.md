---
title: Add AstralPass Login to Your Website
description: A beginner-friendly guide to letting only your community into your website, using AstralPass and OAuth 2.0.
---

Do you have a website that only your community should see? AstralPass can guard the door for you.

You add one button: **Login with AstralPass**. AstralPass then checks whether the visitor belongs to your community. For example, whether they are in your DAC, or have a certain Discord role. Your website only hears the answer.

## How it works

Think of your website as a club, and AstralPass as the membership desk next door:

1. A visitor arrives at your club. You send them to the membership desk.
2. The desk checks who they are, and whether they are a member.
3. If they are, the desk gives them a ticket that works only once.
4. The visitor brings you the ticket. You call the desk: "Is this ticket real?"
5. The desk says yes, and you let the visitor in.

You never see their Discord password. Normally you only learn that they are allowed in. If your website needs more, such as their Discord name, you can [ask for it](#ask-for-more-information).

This way of working is called **OAuth 2.0**. It is the same idea behind buttons like "Sign in with Google". Here is the same story with the real names:

```mermaid
sequenceDiagram
    participant V as Visitor
    participant W as Your website
    participant A as AstralPass
    V->>W: Clicks the button
    W->>V: Go to AstralPass
    V->>A: Signs in with Discord
    A->>A: Checks your rules
    A->>V: Go back, with this code
    V->>W: Here is my code
    W->>A: Is this code real?
    A->>W: Yes, here is a token
    W->>A: Who is this?
    A->>W: The visitor's ID
    W->>V: Welcome in!
```

The four steps between your website and AstralPass happen behind the scenes, from server to server. That is where your website proves who it is, with its client secret.

If the visitor doesn't meet your requirements, AstralPass sends them back with an error instead of a code.

### Words you will see

| Word | What it means |
| --- | --- |
| Callback URL | The page on your website where AstralPass sends people back to. Also called "redirect URI". |
| Client ID | Your website's username at AstralPass. |
| Client secret | Your website's password at AstralPass. |
| Code | The ticket from the story. It works once, for 60 seconds. |
| Access token | What you get in exchange for the code. You use it to ask who the visitor is. |
| State | A random text you send along and get back. It proves that the visitor started this login on your website. |
| PKCE | An extra lock on the code, so that a stolen code is useless. Say "pixy". |

### Want to know more about OAuth?

You don't need to for this guide, but these are good:

- [An Illustrated Guide to OAuth](https://developer.okta.com/blog/2019/10/21/illustrated-guide-to-oauth-and-oidc) by Okta: friendly, with drawings. You can skip the part about OpenID Connect, which AstralPass doesn't use.
- [OAuth 2 Simplified](https://aaronparecki.com/oauth-2-simplified/) by Aaron Parecki: more detail, for developers.

## What you need

- **A website with its own server code**, such as Node.js, PHP or Python. A website made only of HTML files can't keep the client secret safe.
- **HTTPS**, so an address that starts with `https://`. While testing on your own computer, `http://localhost` is fine.
- **The AstralPass admin**, who has to register your website first.

## Step 1: Ask to be registered

Send this to the AstralPass admin:

- **The name of your website.** Visitors see it when they log in.
- **Your callback URL.** For example `https://example.com/oauth/callback`. To test on your own computer, also ask for `http://localhost:3000/oauth/callback`.
- **Who may come in.** For example, "everyone with the Verified role in our Discord server".
- **Where people can get help** if they are refused. This is optional.
- **What else you want to know** about your visitors, if anything. See [Ask for more information](#ask-for-more-information).

You get three things back: a **client ID**, a **client secret**, and an **app ID**. The app ID stands for your list of requirements.

:::caution[Keep the client secret secret]
Treat it like a password. Never put it in a web page, in browser code, or on GitHub. Did it leak? Ask the AstralPass admin for a new one. The old one stops working right away.
:::

## Step 2: Add the login to your server

Below is a complete, working website with one members-only page. It uses Node.js, version 20 or newer. The numbered comments show each step of the login.

First install two packages:

```bash
npm install express@5 express-session@1
```

Then save this as `server.mjs`:

```js
// server.mjs
import { createHash, randomBytes } from 'node:crypto';
import express from 'express';
import session from 'express-session';

const ASTRALPASS_URL = 'https://login.astralpass.com';
const {
	ASTRALPASS_CLIENT_ID,
	ASTRALPASS_CLIENT_SECRET,
	ASTRALPASS_APP_ID,
	ASTRALPASS_REDIRECT_URI, // Exactly the callback URL you registered
	SESSION_SECRET, // A long random text of your own
	PORT = 3000,
} = process.env;
const LOGIN_DURATION = 60 * 60 * 1000; // 1 hour

const app = express();
app.set('trust proxy', 1); // Needed when a proxy in front of your server handles HTTPS
app.use(
	session({
		secret: SESSION_SECRET,
		resave: false,
		saveUninitialized: false,
		cookie: {
			httpOnly: true,
			sameSite: 'lax',
			secure: ASTRALPASS_REDIRECT_URI.startsWith('https:'),
		},
	}),
);

const randomText = () => randomBytes(32).toString('base64url');

// 1. Send the visitor to AstralPass.
app.get('/login', (req, res) => {
	const state = randomText();
	const verifier = randomText();
	req.session.login = { state, verifier };

	const url = new URL('/oauth/authorize', ASTRALPASS_URL);
	url.search = new URLSearchParams({
		client_id: ASTRALPASS_CLIENT_ID,
		redirect_uri: ASTRALPASS_REDIRECT_URI,
		response_type: 'code',
		scope: 'astralpass.identity',
		state,
		code_challenge: createHash('sha256').update(verifier).digest('base64url'),
		code_challenge_method: 'S256',
	}).toString();
	res.redirect(url.toString());
});

// 2. AstralPass sends the visitor back here.
app.get('/oauth/callback', async (req, res) => {
	const { state, code, error } = req.query;
	const login = req.session.login;
	delete req.session.login; // Every login attempt works only once

	if (!login || state !== login.state) {
		return res.status(400).send('This login has expired. <a href="/login">Try again</a>');
	}
	if (error === 'access_denied') {
		return res
			.status(403)
			.send('You were not signed in. You cancelled, or you do not have access yet. <a href="/">Back</a>');
	}
	if (error || typeof code !== 'string') {
		return res
			.status(503)
			.send('AstralPass could not check your access yet. <a href="/login">Try again in a minute</a>');
	}

	// 3. Exchange the code for an access token.
	const credentials = [ASTRALPASS_CLIENT_ID, ASTRALPASS_CLIENT_SECRET]
		.map(encodeURIComponent)
		.join(':');
	const tokenResponse = await fetch(new URL('/oauth/token', ASTRALPASS_URL), {
		method: 'POST',
		headers: { authorization: `Basic ${Buffer.from(credentials).toString('base64')}` },
		body: new URLSearchParams({
			grant_type: 'authorization_code',
			code,
			redirect_uri: ASTRALPASS_REDIRECT_URI,
			code_verifier: login.verifier,
		}),
	});
	if (!tokenResponse.ok) {
		return res.status(503).send('Signing in failed. <a href="/login">Try again</a>');
	}
	const { access_token } = await tokenResponse.json();

	// 4. Ask who signed in.
	const userResponse = await fetch(new URL('/oauth/userinfo', ASTRALPASS_URL), {
		headers: { authorization: `Bearer ${access_token}` },
	});
	const user = userResponse.ok ? await userResponse.json() : null;
	if (!user?.sub || user.app_id !== ASTRALPASS_APP_ID) {
		return res.status(503).send('Signing in failed. <a href="/login">Try again</a>');
	}

	// 5. Start your own session, with a fresh session ID.
	req.session.regenerate((sessionError) => {
		if (sessionError) return res.status(500).send('Signing in failed.');
		req.session.user = { id: user.sub, expiresAt: Date.now() + LOGIN_DURATION };
		res.redirect('/members');
	});
});

// Put this in front of everything you want to protect.
function membersOnly(req, res, next) {
	if (req.session.user?.expiresAt > Date.now()) return next();
	res.redirect('/');
}

app.get('/', (req, res) => {
	res.send('<a href="/login">Login with AstralPass</a>');
});

app.get('/members', membersOnly, (req, res) => {
	res.send('Welcome, member! <form method="post" action="/logout"><button>Log out</button></form>');
});

app.post('/logout', (req, res) => {
	req.session.destroy(() => res.redirect('/'));
});

app.listen(PORT, () => console.log(`Listening on port ${PORT}`));
```

Save your settings in a file named `.env`, next to `server.mjs`:

```ini
ASTRALPASS_CLIENT_ID=your-client-id
ASTRALPASS_CLIENT_SECRET=your-client-secret
ASTRALPASS_APP_ID=your-app-id
ASTRALPASS_REDIRECT_URI=http://localhost:3000/oauth/callback
SESSION_SECRET=a-long-random-text-you-make-up
```

Add `.env` to your `.gitignore` file, so that you don't publish your secret by accident. Now start your website:

```bash
node --env-file=.env server.mjs
```

Open `http://localhost:3000` and click the link.

:::note[Before you put this online]
This example remembers logins in memory, so everyone is logged out when it restarts. That is fine for testing. For a real website, pick [a session store](https://github.com/expressjs/session#compatible-session-stores).
:::

### Already using an OAuth library?

Then you may only need these settings:

| Setting | Value |
| --- | --- |
| Authorization URL | `https://login.astralpass.com/oauth/authorize` |
| Token URL | `https://login.astralpass.com/oauth/token` |
| User info URL | `https://login.astralpass.com/oauth/userinfo` |
| Scope | `astralpass.identity`, plus [anything else you ask for](#ask-for-more-information) |
| Response type | `code` |
| PKCE | Required, method `S256` |
| Client authentication | HTTP Basic (`client_secret_basic`) |

If the library offers both "OAuth 2.0" and "OpenID Connect", choose OAuth 2.0. AstralPass has no ID token and no discovery URL.

## Step 3: Add the button

Link the button to your own `/login` page, not straight to AstralPass. Your server has to start each login.

```html
<a class="astralpass-login" href="/login">
	<img src="/astralpass-logo.png" alt="" width="29" height="29">
	Login with AstralPass
</a>
```

```css
.astralpass-login {
	display: inline-flex;
	align-items: center;
	gap: 0.75rem;
	padding: 0.75rem 1.25rem;
	border: 1px solid #b8b3ff;
	border-radius: 0.8rem;
	background: #302b63;
	color: #fff;
	font-weight: 600;
	text-decoration: none;
}

.astralpass-login img {
	object-fit: contain;
}

.astralpass-login:hover {
	background: #3a3474;
}

.astralpass-login:focus-visible {
	outline: 2px solid #b8b3ff;
	outline-offset: 3px;
}
```

[Download the AstralPass logo](/brand/astralpass-logo.png) and place it on your website.

## Button, or straight to the login?

What should happen when someone who isn't logged in opens a members-only page? That is up to you. AstralPass works the same either way.

| | Show a button first | Send them straight to the login |
| --- | --- | --- |
| **What visitors see** | Your own page, with the login button | The AstralPass page, right away |
| **Good for** | Websites that also have public pages, or visitors who don't know AstralPass yet | Websites that are only for members |

The example shows a button first. To send people straight to the login, change the last line of `membersOnly`:

```js
function membersOnly(req, res, next) {
	if (req.session.user?.expiresAt > Date.now()) return next();
	res.redirect('/login'); // Was: res.redirect('/')
}
```

Visitors still click **Continue with Discord** on the AstralPass page, so nobody is logged in without noticing.

If you choose this, keep these pages open to everyone:

- **The page that says someone was refused.** Otherwise they are sent back to the login again and again.
- **The page people see after logging out.** Otherwise logging out takes them straight back to the login.

For API routes, don't redirect. Answer with status `401` instead, and let your page show the button.

## What you learn about a visitor

AstralPass answers "Who is this?" with:

```json
{
	"sub": "v2_Jx3…",
	"app_id": "your-app-id",
	"scope": "astralpass.identity"
}
```

- **If you get this answer, the visitor may come in.** People who don't meet your requirements never get this far.
- **`sub` is the visitor's ID on your website.** It is the same every time they log in, so you can use it to remember their settings. Other websites get a different ID for the same person.
- **You don't get** their Discord name or wallets, unless you ask for them. You never get their email address.

## Ask for more information

Would you like to greet visitors by name, or show their Player Profiles? Then ask for it with a **scope**. That is a word you add to the login, which says what you want to know:

| Scope | What you get | Field in the answer |
| --- | --- | --- |
| `astralpass.identity` | The visitor's ID on your website. Always needed. | `sub` |
| `astralpass.discord` | Their Discord name and picture | `discord` |
| `astralpass.wallets` | The addresses of all their linked wallets | `wallets` |
| `astralpass.profiles.verified` | Star Atlas Player Profiles from their linked wallets: address, name and faction | `verified_profiles` |
| `astralpass.profiles.unverified` | Player Profiles they typed in themselves: address and type | `unverified_profiles` |
| `astralpass.lockers` | Their POLIS and ATLAS Lockers | `lockers` |

Want both kinds of Player Profile? `astralpass.profiles` is short for both. You still get two separate lists.

To use it:

1. **Tell the AstralPass admin which scopes you need.** Your website can only ask for scopes it is registered for.
2. **Add them to the login**, with a space in between. In the example, change the `scope` line in step 1:

   ```js
   scope: 'astralpass.identity astralpass.discord astralpass.profiles',
   ```

3. **Read the extra fields** from the same answer. In the example, that is `user` in step 4. Save what you need in your own session.

### What the answer looks like

With every scope, you get this:

```json
{
	"sub": "v2_Jx3…",
	"app_id": "your-app-id",
	"scope": "astralpass.identity astralpass.discord …",
	"discord": {
		"username": "pilot",
		"global_name": "Pilot One",
		"avatar_url": "https://cdn.discordapp.com/avatars/…"
	},
	"wallets": ["7xKX…"],
	"verified_profiles": [
		{ "address": "9aBc…", "name": "Ace", "faction": "oni" }
	],
	"unverified_profiles": [
		{ "address": "3dEf…", "type": "C4 PTR" }
	],
	"lockers": {
		"polis": [
			{
				"wallet": "7xKX…",
				"locked": 10000,
				"voting_power": 59988.93,
				"unlocks_at": "2029-12-30T11:06:34.000Z",
				"expired": false
			}
		],
		"atlas": [
			{
				"wallet": "7xKX…",
				"staked": 26000,
				"active_stake": 26000,
				"pending_rewards": 1.5,
				"estimated_daily_rewards": 0.025,
				"unstaked_at": null
			}
		]
	}
}
```

You only get the fields you asked for. The first three are always there. A list is empty (`[]`) when there is nothing to show.

**Always**

| Field | What it is |
| --- | --- |
| `sub` | The visitor's ID on your website. |
| `app_id` | Your app ID. Check that it is yours. |
| `scope` | The scopes you got, with spaces in between. Shorthands are written out. |

**`discord`**

| Field | What it is |
| --- | --- |
| `username` | Their Discord username. |
| `global_name` | The name Discord shows, or `null` if they didn't set one. |
| `avatar_url` | The address of their picture, or `null` if they have none. |

**`wallets`** is a list of Solana addresses.

**`verified_profiles`**

| Field | What it is |
| --- | --- |
| `address` | The address of the Player Profile. |
| `name` | The player's name, or `null` if it is unknown. |
| `faction` | `mud`, `oni`, `ustur` or `unaligned`. |

**`unverified_profiles`**

| Field | What it is |
| --- | --- |
| `address` | The address the visitor typed in. |
| `type` | What it is for, such as `C4 PTR`. |

There is no name or faction here, because AstralPass only knows what the visitor typed in.

**`lockers`** has two lists, `polis` and `atlas`. The whole field is `null` when Star Atlas can't be reached. That doesn't mean that the visitor has no Lockers.

| Field in `polis` | What it is |
| --- | --- |
| `wallet` | The wallet this Locker belongs to. |
| `locked` | The number of POLIS locked. |
| `voting_power` | Their voting power right now. |
| `unlocks_at` | When the lock ends. |
| `expired` | `true` when the lock has ended. |

| Field in `atlas` | What it is |
| --- | --- |
| `wallet` | The wallet this Locker belongs to. |
| `staked` | The number of ATLAS in the Locker. |
| `active_stake` | The part of it that counts right now. |
| `pending_rewards` | Rewards they can still claim, in POLIS. |
| `estimated_daily_rewards` | Expected rewards per day, in POLIS. |
| `unstaked_at` | When they started a withdrawal, or `null`. |

### What your visitors see

AstralPass always shows what your website receives **before** the visitor signs in, at every login. If you ask for nothing extra, it says "Absolutely nothing", and mentions that your website learns two things: that they passed your access check, and their private ID.

Some information gives away more than you would think. A Player Profile, for example, leads to the wallet that owns it. AstralPass tells your visitors that too.

They agree to the whole list or don't sign in. So ask only for what you really use: a long list scares people away.

### Good to know

- **An unverified profile proves nothing.** The visitor typed in the address, so it can belong to someone else. Never use it to decide what someone may do.
- **Verified profiles can lag behind.** After someone links a new wallet, its profiles can take up to an hour to appear. A profile that was moved to another wallet can stay in the list for about two hours.
- **Names can contain anything**, also pieces of HTML. Escape them before you show them on a page, as you would with any text from a visitor.
- **This is personal data.** Wallets and Discord pictures can show who someone is on other websites too. Keep only what you need, and don't share it.
- **The information is a snapshot.** You get fresh information the next time the visitor logs in.

## How long should someone stay logged in?

You decide. **We suggest one hour**, as in the example.

AstralPass checks at the door, not while someone is inside. If a person leaves your community, they can stay until their login on your website ends. AstralPass updates its checks about once an hour, so a much shorter time helps little, and people would have to log in again and again.

## When something goes wrong

### Messages for your visitors

Sometimes AstralPass sends a visitor back with an `error` instead of a `code`:

| Error | What it means | What to do |
| --- | --- | --- |
| `access_denied` | They don't meet the requirements, have no AstralPass account, or clicked Cancel. | Explain how to get access. Don't send them straight back to the login, or they go round in circles. |
| `temporarily_unavailable` | AstralPass couldn't check yet. This can happen the first time someone logs in. | Ask them to try again in a minute. They have not been refused. |
| Anything else | Usually a mistake in your settings. | Read `error_description` in the address bar. |

### Messages while you are building

| What you see | What is probably wrong |
| --- | --- |
| `Unknown client` | The client ID is wrong, or your website isn't registered yet. |
| `Redirect URI is not exactly registered` | Your callback URL is not exactly the one you registered. Look at `http` or `https`, `www`, the port number, and a slash at the end. |
| `invalid_scope` | You ask for a scope that your website isn't registered for, that is misspelled, or you left out `astralpass.identity`. |
| `invalid_client` | The client secret is wrong, or was not sent with HTTP Basic. |
| `invalid_grant` | The code was already used, is older than 60 seconds, or doesn't belong to this login. Start a new login. |
| Status `503` from the user info URL | AstralPass couldn't get everything the visitor agreed to share. Try again in a moment, with the same access token. It works for 5 minutes. |

## Before you go live

- Your live callback URL is registered, and starts with `https://`.
- The client secret is only on your server.
- Every members-only page **and API route** checks the login on the server. Hiding a page with JavaScript doesn't protect it.
- You tried it with someone who may come in, **and** with someone who may not.

You can see it working on [demo.astralpass.com](https://demo.astralpass.com). That website has its own requirements, so it may refuse you. Then you see what your visitors would see.

## Using an AI agent?

Copy this to your coding agent, and change the last three lines:

```text
Add "Login with AstralPass" to my website. Follow this guide exactly:
https://raw.githubusercontent.com/AstralPass/astralpass-docs/main/src/content/docs/websites/add-astralpass-login.md

Rules:
- Use the OAuth 2.0 authorization code flow with PKCE (S256) and a new random state for every login.
- Do the token and userinfo requests on the server. Never send the client secret to the browser.
- Authenticate to the token URL with HTTP Basic.
- Compare app_id in the userinfo response with my app ID.
- Then create the website's own session of at most 1 hour, with a new session ID. Do not store the access token.
- Check that session on the server for every protected page and API route.
- On access_denied, show a message. Do not restart the login automatically.
- Do not use OpenID Connect, ID tokens, discovery or refresh tokens. AstralPass does not have them.
- Ask only for the scopes listed below. Escape names before showing them, and never treat unverified_profiles as proof of anything.
- Read the client ID, client secret, app ID and callback URL from environment variables. Ask me for them, and never make them up.

When someone is not logged in: show the login button first (or: send them straight to the login)
Protect these pages: /members
Scopes: astralpass.identity
```
