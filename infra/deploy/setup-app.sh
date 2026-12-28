#!/usr/bin/env bash
# Run on the app VM from /opt/ipp-src:   infra/deploy/setup-app.sh interview.example.com
# Installs Docker, creates infra/deploy/.env.prod with generated secrets (first run only),
# gets the images, migrates and seeds the database, starts the stack and waits until it answers.
#
# The images are built here, which takes this host ten minutes, unless IPP_IMAGES and IPP_TAG name
# ones to pull: <IPP_IMAGES>-api:<IPP_TAG>, and -web and -lsp. With IPP_REGISTRY_USER set, the
# registry's password is read from standard input.
# The server takes no Anthropic key: users supply their own in the app.
set -euo pipefail
SITE_HOST=${1:?usage: setup-app.sh <hostname>}
cd "$(dirname "$0")"

if ! command -v docker >/dev/null; then
  sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2
  sudo usermod -aG docker "$USER"
fi
DC="sudo docker compose --env-file .env.prod -f compose.prod.yml"

if [ ! -f .env.prod ]; then
  umask 077
  cat > .env.prod <<ENV
SITE_HOST=$SITE_HOST
POSTGRES_PASSWORD=$(openssl rand -hex 24)
REDIS_PASSWORD=$(openssl rand -hex 24)
REDIS_JUDGE_PASSWORD=$(openssl rand -hex 24)
BETTER_AUTH_SECRET=$(openssl rand -hex 32)
REDIS_BIND_IP=$(hostname -I | awk '{print $1}')
ENV
  echo "Created .env.prod (optional settings: see env.prod.example)."
fi

if [ -n "${IPP_IMAGES:-}" ]; then
  # A configuration of its own, so that the password does not stay on the host.
  config=$(mktemp -d)
  trap 'sudo rm -rf "$config"' EXIT
  if [ -n "${IPP_REGISTRY_USER:-}" ]; then
    sudo docker --config "$config" login "${IPP_IMAGES%%/*}" -u "$IPP_REGISTRY_USER" --password-stdin
  fi
  pulls=()
  for name in api web lsp; do
    sudo docker --config "$config" pull -q "$IPP_IMAGES-$name:$IPP_TAG" &
    pulls+=($!)
  done
  for pull in "${pulls[@]}"; do wait "$pull"; done
  # Under the names compose.prod.yml has, so that a later `docker compose up` by hand starts these.
  for name in api web lsp; do sudo docker tag "$IPP_IMAGES-$name:$IPP_TAG" "ipp-$name:prod"; done
else
  $DC build
fi
$DC run --rm tools
$DC up -d
$DC ps

# Through the web container's rewrite to the API, so it takes both to answer.
$DC exec -T web node -e '
  const end = Date.now() + 60_000;
  const answers = () => fetch("http://127.0.0.1:3000/api/me").then((r) => r.status < 500, () => false);
  while (!(await answers())) {
    if (Date.now() > end) throw new Error("the site does not answer; see docker compose logs api web");
    await new Promise((r) => setTimeout(r, 500));
  }
  console.log("the site answers");
' --input-type=module

if [ -n "${IPP_IMAGES:-}" ]; then
  # Old deploys, but not the last few days': those are what a rollback starts at once.
  sudo docker image prune -af --filter until=72h \
    --filter label=org.opencontainers.image.source=https://github.com/minip8/ipp >/dev/null
fi
# Not when the output goes to a CI log (gcp.sh deploy sets this): the URL contains a password.
if [ -z "${IPP_NO_SECRET_OUTPUT:-}" ]; then
  echo
  echo "Judge REDIS_URL (put it in /etc/ipp/judge.env on the judge VM):"
  echo "  REDIS_URL=redis://judge:$(grep '^REDIS_JUDGE_PASSWORD=' .env.prod | cut -d= -f2)@$(grep '^REDIS_BIND_IP=' .env.prod | cut -d= -f2):6379"
fi
