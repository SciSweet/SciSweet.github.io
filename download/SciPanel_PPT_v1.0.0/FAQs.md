# FAQ: "Internet connection required to verify trial status"

## Why am I seeing this message even though I'm connected to the internet?

SciSuite plugins verify trial status through a secure (HTTPS) connection to our server. In rare cases, your computer or network may be online but unable to complete this specific connection. Common causes include:

- **Corporate or university networks** that use firewalls, web filters, or TLS inspection, which can block connections to certain servers even when general browsing works fine.
- **Missing root certificates** on your system. Our server uses certificates issued by Google Trust Services. Some older or unpatched Windows installations may not have these certificates in the trusted store.
- **VPN or proxy software** that intercepts or restricts HTTPS connections.
- **Antivirus or security software** that performs HTTPS scanning and interferes with the connection.

## How to fix it

Try the following steps in order:

1. **Check Windows Update.** Go to Settings → Update & Security → Windows Update and install all available updates. Windows distributes trusted root certificate updates through Windows Update.

2. **Try a different network.** If you are on a corporate or university network, try connecting through a mobile hotspot or home Wi-Fi. If the plugin works on a different network, your organization's network is blocking the connection.

3. **Install the Google Trust Services root certificate manually.** Open PowerShell **as Administrator** and run:

   ```
   certutil -urlcache -split -f "http://pki.goog/repo/certs/gtsr1.der" gtsr1.der
   certutil -addstore Root gtsr1.der
   del gtsr1.der
   ```

4. **Check your antivirus settings.** If you use antivirus software with HTTPS/SSL scanning (e.g., Kaspersky, ESET, Bitdefender), try temporarily disabling the HTTPS scanning feature and restarting PowerPoint.

5. **Check your proxy settings.** If your organization uses a proxy, ensure that `scisuite.cc` is in the allow list. Your IT department can help with this.

## What happens if I can't resolve this?

The plugin includes a 24-hour offline grace period. If the trial was previously verified successfully, you can continue using the plugin for up to 24 hours without an internet connection (or without a successful server check). After 24 hours, a new successful connection is required.

## Still need help?

Contact us at **support@scisuite.cc** with the following information:

- Your Windows version (run `winver` to check)
- Your network environment (home, university, corporate)
- Whether the plugin works on a different network (e.g., mobile hotspot)
