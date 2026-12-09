# Install WeekFlow

Docker and Docker Compose must already be installed. Run these commands on the Linux computer hosting WeekFlow.

## 1. Create the folder and download the files

```bash
mkdir -m 700 ~/weekflow-docker && cd ~/weekflow-docker

WF_DOWNLOAD_BASE="https://raw.githubusercontent.com/Cheech506/WeekFlow/4b2c3b1892a7aa67e05ba6551f7c8b8ce65faee6"

curl -fL "$WF_DOWNLOAD_BASE/compose.release.yaml" -o compose.release.yaml

curl -fL "$WF_DOWNLOAD_BASE/deploy/.env.example" -o .env.example

cp -n .env.example .env && chmod 600 .env

openssl rand -hex 32
```

Copy the generated password, then open the settings:

```bash
nano .env
```

Change these three values. Replace `YOUR_SERVER_IP` with the Linux computer's IP address and use the password you just generated:

```dotenv
WF_SERVER_HOST=YOUR_SERVER_IP
WF_BIND_ADDRESS=YOUR_SERVER_IP
WF_POSTGRES_PASSWORD=YOUR_GENERATED_PASSWORD
```

Leave the other values unchanged. The default ports are **9443 for HTTPS** and **9080 for HTTP**; change them if another application already uses them. Keep the two ports different.

Save with **Ctrl+O**, press **Enter**, then exit with **Ctrl+X**.

## 2. Start WeekFlow and get the setup code

```bash
sudo docker compose -f compose.release.yaml up -d

sudo docker compose -f compose.release.yaml exec weekflow-api python -m app.issue_setup_code
```

The first command downloads the images and starts WeekFlow. The second prints the private code used to create your first account.

## 3. Open WeekFlow

Open **https://YOUR_SERVER_IP:9443** in your browser. Use your chosen HTTPS port if you changed it. Enter the setup code and create your username and password.

For local HTTPS, each phone or computer must trust this installation's Caddy root certificate. That is a separate, one-time step before signing in securely.

## Optional: Private access with Tailscale

This lets your phone and computers reach WeekFlow away from home.

### 1. Install Tailscale on the Linux server

Skip the installation command if Tailscale is already installed.

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
```

Open the sign-in link printed in the terminal. Install Tailscale on your phone or computer too, and connect it to the same tailnet.

### 2. Add the WeekFlow Tailscale files

Copy the two files included with this guide into your installation folder:

- `compose.tailscale.yaml` → `~/weekflow-docker/compose.tailscale.yaml`
- `deploy/Caddy.tailscale` → `~/weekflow-docker/deploy/Caddy.tailscale`

Create the `deploy` folder if needed:

```bash
cd ~/weekflow-docker
mkdir -p deploy
nano .env
```

Add these lines. Replace the example hostname with your server's full Tailscale DNS name, shown on the Tailscale admin console's Machines page:

```dotenv
WF_TAILSCALE_HOST=your-server.your-tailnet.ts.net
WF_TAILSCALE_PROXY_PORT=52785
```

Keep your existing LAN settings. Save and exit Nano.

### 3. Start the private connection

```bash
sudo docker compose -f compose.release.yaml -f compose.tailscale.yaml up -d --no-deps weekflow-web

sudo tailscale serve status
```

If Tailscale Serve is not already using port **52783**, run:

```bash
sudo tailscale serve --bg --https=52783 http://127.0.0.1:52785

tailscale serve status
```

If prompted, follow Tailscale's link to enable HTTPS. If 52783 already serves another application, choose a different unused Serve port instead.

Open the HTTPS address printed by Tailscale in your browser, or enter it as the server address in the WeekFlow iPhone app. Sign in with your WeekFlow account.

Your client device must be connected to Tailscale and allowed to reach the server. This address has a trusted HTTPS certificate; it does not need the manual Caddy certificate installation used for the LAN address. The `--bg` option keeps Serve running after you close the terminal and across server restarts.

Use both Compose files in future configuration/update commands to keep Tailscale access configured.

[Tailscale installation](https://tailscale.com/download/linux) · [Tailscale Serve documentation](https://tailscale.com/docs/reference/tailscale-cli/serve)
