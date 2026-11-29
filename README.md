# Command Center (phone view)
One page for the projects I manage. **Today**: what needs me across all projects, urgent first. **Projects**: one card per project (Rashtra Times, RaveConnects, Goalify, Daily Stories) with numbers, waiting items and daily ideas to improve. **Shorts**: live view counts for the four YouTube channels (YouTube API key stays in this browser).

Project data is published every 30 min by the Command Center on my Mac as an encrypted file (AES-GCM) in a secret gist; this page decrypts it in the browser with a passphrase typed once (`CC_SNAPSHOT_PASSPHRASE` in `~/command-center/.env.local`). Nothing readable is published.
