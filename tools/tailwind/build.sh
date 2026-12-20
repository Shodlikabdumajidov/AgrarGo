#!/usr/bin/env bash
# index.html va js/*.js dagi Tailwind klasslaridan css/tailwind.css ni yig'adi (minify). Yangi klass qo'shgandan keyin qayta ishga tushiring.
set -e
cd "$(dirname "$0")/../.."
npx --yes tailwindcss@3.4.17 -c tools/tailwind/tailwind.config.js -i tools/tailwind/input.css -o css/tailwind.css --minify
