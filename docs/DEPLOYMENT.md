# Deployment

Needs a host with a **persistent disk** and HTTPS (a VM, or a container host with volumes). Static hosts such as Netlify cannot run the server. Run a single instance (SQLite and in-memory rate limits).

```bash
docker build -t quick-meds .
docker run -d -p 3000:3000 -v quickmeds-data:/data \
  -e ENCRYPTION_KEY=$(openssl rand -hex 32) \
  -e APP_ORIGIN=https://your-domain.example \
  -e TRUST_PROXY=true quick-meds
```
Save the encryption key in a secret manager before running; reuse it on every restart. Put an HTTPS reverse proxy in front.

Payments: production refuses the simulator unless `ALLOW_SIMULATOR=true` (staging only, since it marks orders paid without money). All variables are listed in `.env.example`.

Database: `db/migrations/*.sql` run automatically on start. Add new numbered files; never edit applied ones. Back up the whole data volume and, separately, the key.

Not yet verified: the Docker image has not been built, and nothing has been deployed.
