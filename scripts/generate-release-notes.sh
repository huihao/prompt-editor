#!/bin/sh
set -eu

# Generate Markdown release notes with direct download links for packaged macOS artifacts.
# Usage: scripts/generate-release-notes.sh <repo> <tag> <version> [unsigned|signed]

REPO=${1:-}
TAG=${2:-}
VERSION=${3:-}
MODE=${4:-unsigned}

if [ -z "$REPO" ] || [ -z "$TAG" ] || [ -z "$VERSION" ]; then
  echo "usage: $0 <owner/repo> <tag> <version> [unsigned|signed]" >&2
  exit 2
fi

BASE_URL="https://github.com/$REPO/releases/download/$TAG"
DMG="PromptEditor-$VERSION-macos-universal.dmg"
TAR="PromptEditor-$VERSION-macos-universal.tar.gz"
DMG_SHA="$DMG.sha256"
TAR_SHA="$TAR.sha256"

cat <<EOF
## Downloads

| Artifact | Download | Checksum |
| --- | --- | --- |
| macOS Universal (\`.dmg\`, recommended) | [Download \`$DMG\`]($BASE_URL/$DMG) | [\`$DMG_SHA\`]($BASE_URL/$DMG_SHA) |
| macOS Universal (\`.tar.gz\`) | [Download \`$TAR\`]($BASE_URL/$TAR) | [\`$TAR_SHA\`]($BASE_URL/$TAR_SHA) |

Release page: https://github.com/$REPO/releases/tag/$TAG

### Verify Checksum

\`\`\`bash
shasum -a 256 -c $DMG_SHA
\`\`\`
EOF

if [ "$MODE" = "unsigned" ]; then
  cat <<'EOF'

> **Note:** This build is automatically packaged and **unsigned / not notarized**.
> On first launch, macOS Gatekeeper may block it. Right-click the app and choose **Open**, or run:
>
> ```bash
> xattr -dr com.apple.quarantine /Applications/PromptEditor.app
> ```
EOF
fi
