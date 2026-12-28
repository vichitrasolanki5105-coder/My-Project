# Self-Hosted Judge0 CE Service (Isolated Execution)

This directory contains a hardened, isolated Docker Compose deployment for **Judge0 Community Edition** used by InterviewAI's Coding Interview Mode.

- Candidate code runs inside Judge0 sandbox workers (`isolate` + cgroups), **never** inside Express or Vercel serverless functions.
- Judge0 uses its own isolated `judge0_net` network, PostgreSQL, and Redis — completely separate from MongoDB Atlas and the main backend.
- The server binds strictly to `127.0.0.1:2358` by default; place Nginx/Caddy with HTTPS in front and enforce `X-Auth-Token`.

## Requirements
- Linux host (Ubuntu 22.04+ / Oracle Cloud Always Free Ampere or AMD VM / AWS EC2 / DigitalOcean Droplet) with Docker Engine and Docker Compose v2.
- At least **2 vCPU / 4 GB RAM** recommended for smooth Java/C++ compilation.
- On hosts using cgroup v2, verify `isolate` compatibility (Judge0 1.13.1 works smoothly with Ubuntu 22.04 / cgroup v1 kernel flag `systemd.unified_cgroup_hierarchy=0` if required).

## Deployment Steps
1. Copy `judge0-service/` to your Linux server.
2. Create `.env` from `.env.example` and generate strong secrets:
   ```bash
   cp .env.example .env
   ```
   Replace all `replace_with_*` values using `openssl rand -hex 32`.
3. Start the isolated Judge0 stack:
   ```bash
   docker compose up -d db redis
   sleep 10
   docker compose up -d
   ```
4. Verify health locally on the server:
   ```bash
   curl -H "X-Auth-Token: <YOUR_AUTHN_TOKEN>" http://127.0.0.1:2358/languages
   ```
5. Configure InterviewAI backend (`ai-interviewer/backend/.env` or Vercel backend env vars):
   ```env
   JUDGE0_API_URL=https://judge0.your-domain.com
   JUDGE0_AUTH_TOKEN=<YOUR_AUTHN_TOKEN>
   ```
   For managed Judge0 CE on RapidAPI instead of self-hosting, set:
   ```env
   JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
   JUDGE0_API_KEY=<YOUR_RAPIDAPI_KEY>
   ```
6. Restrict inbound firewall rules so only your InterviewAI backend / reverse proxy can reach Judge0.
