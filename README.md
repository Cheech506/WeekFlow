# WeekFlow

WeekFlow is a self-hosted task and goal planner built around 12-week planning cycles. Capture tasks and notes, plan your week, complete daily work, and review your progress.

## Install WeekFlow

**[Start here: install WeekFlow with Docker](deploy/INSTALL.md)**

The guide follows the installation process tested on a fresh Fedora 44 ARM64 VM and a separate Linux amd64 server:

1. Install Docker Engine and Docker Compose.
2. Download the installation configuration.
3. Set your server address, unused ports, and a private database password.
4. Download and start the published images.
5. Trust the installation's HTTPS certificate.
6. Generate the setup code and create your owner account.

The guide includes the actual commands, expected output, certificate setup, and troubleshooting. You do not need Python, Node.js, Expo, a source build, or a separate Caddy installation to run the published server package.

For private access away from home, follow the guide's [optional Tailscale setup](deploy/INSTALL.md#optional-private-access-with-tailscale). Local-network access can work without Tailscale.

## What runs in Docker

| Service | Responsibility |
|---|---|
| weekflow-web | Serve the built website and route HTTPS/API requests through Caddy |
| weekflow-api | Handle authenticated requests with Python and FastAPI |
| weekflow-server | Store records and owner/session data in PostgreSQL |
| weekflow-migrate | Apply database migrations using the API image, then exit |

There are three images and four services. The migration container showing Exited (0) is expected. Accounts, records, and certificate state live in persistent Docker volumes; they are not bundled with the published software.

## Use WeekFlow

- Organize tasks, recurring schedules, goals, and milestones.
- Capture brain dumps and reuse task templates.
- Plan weekly commitments and review unfinished work.
- Complete weekly and cycle reviews and view history.
- Export and import application records as JSON.

The website and API use the same HTTPS address. A one-time setup code issued from the server terminal protects first-owner creation. The API checks authenticated sessions before granting access to private records.

A private standalone iPhone build also supports choosing a server and signing in. Public App Store/TestFlight distribution is not available yet. Browser clients can use the installed server without an iPhone build.

## Development and project status

See [the backend and development README](server/README.md) for API behavior, authentication, architecture, tests, local builds, and remaining work.

The current published server images are version 0.1.0-preview.1. Fresh setup has worked on Linux amd64 and Fedora ARM64. This is a preview: upgrades/rollback, independent installer testing, and platform-specific checks remain. Keep backups before moving or upgrading an existing installation.

If you are developing from the source, use the development instructions rather than replacing an existing installation's private .env or database volumes.
