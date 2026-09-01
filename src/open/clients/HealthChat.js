/*
Copyright 2020 The Matrix.org Foundation C.I.C.

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
*/

import {Maturity, Platform, LinkKind,
    AppleStoreLink, PlayStoreLink, WebsiteLink} from "../types.js";

const trustedWebInstances = [
    "app.healthchat.ch",   // first one is the default one
];

// Custom URL scheme the HealthChat native apps register to open permalinks.
const CUSTOM_SCHEME = "healthchat://";

/**
 * Information on how to deep link to the HealthChat client.
 */
export class HealthChat {
    get id() { return "healthchat.ch"; }

    get platforms() {
        return [
            Platform.Android, Platform.iOS,
            Platform.Windows, Platform.macOS, Platform.Linux,
            Platform.DesktopWeb
        ];
    }

    get icon() { return "images/client-icons/healthchat.png"; }
    get appleAssociatedAppId() {
        return [
            "6G37K72W82.ch.healthchat.element"
        ];
    }
    /**
     * Android App Links targets, written to /.well-known/assetlinks.json at build time.
     * The fingerprint is the SHA-256 of the Play app signing certificate (Play Console ->
     * Setup -> App signing), not the upload certificate. Keep in sync with the same file
     * served by app.healthchat.ch (element-web fork, apps/web/res/.well-known/assetlinks.json).
     */
    get androidAppLinkTargets() {
        return [
            {
                packageName: "ch.healthchat.element",
                sha256CertFingerprints: [
                    "8A:FC:64:57:9F:5A:BA:4F:53:39:94:72:8E:30:39:08:06:C8:68:6A:ED:61:76:58:BF:4B:AC:4B:67:25:5C:FD"
                ],
            },
        ];
    }
    get name() { return "HealthChat"; }
    get description() { return 'Secure communication for healthcare.'; }
    get homepage() { return "https://healthchat.ch"; }
    get author() { return "HealthChat"; }
    getMaturity(platform) { return Maturity.Stable; }

    getDeepLink(platform, link) {
        let fragmentPath;
        switch (link.kind) {
            case LinkKind.User:
                fragmentPath = `user/${encodeURIComponent(link.identifier)}`;
                break;
            case LinkKind.Room:
                fragmentPath = `room/${encodeURIComponent(link.identifier)}`;
                break;
            case LinkKind.Group:
                fragmentPath = `group/${encodeURIComponent(link.identifier)}`;
                break;
            case LinkKind.Event:
                fragmentPath = `room/${encodeURIComponent(link.identifier)}/${encodeURIComponent(link.eventId)}`;
                break;
        }

        if ((link.kind === LinkKind.Event || link.kind === LinkKind.Room) && link.servers.length > 0) {
            fragmentPath += '?' + link.servers.map(server => `via=${encodeURIComponent(server)}`).join('&');
        } else if (link.kind === LinkKind.User) {
            // The web app only opens/creates the DM when action=chat is present; without it
            // #/user/<id> renders the profile card. The native apps parse and discard this
            // param, so it is safe to emit on every platform.
            fragmentPath += '?action=chat';
        }

        const isWebPlatform = platform === Platform.DesktopWeb || platform === Platform.MobileWeb;
        if (isWebPlatform || platform === Platform.iOS) {
            // iOS uses the universal link: the app intercepts app.healthchat.ch when
            // installed (applinks entitlement), and falls back to the web app otherwise.
            let instanceHost = trustedWebInstances[0];
            if (isWebPlatform && trustedWebInstances.includes(link.webInstances[this.id])) {
                instanceHost = link.webInstances[this.id];
            }
            return `https://${instanceHost}/#/${fragmentPath}`;
        } else if (platform === Platform.Linux || platform === Platform.Windows || platform === Platform.macOS) {
            return `${CUSTOM_SCHEME}vector/webapp/#/${fragmentPath}`;
        } else {
            return `${CUSTOM_SCHEME}${fragmentPath}`;
        }
    }

    getLinkInstructions(platform, link) {}
    getCopyString(platform, link) {}
    getInstallLinks(platform) {
        switch (platform) {
            case Platform.iOS: return [new AppleStoreLink('healthchat', 'id6743060078')];
            case Platform.Android: return [new PlayStoreLink('ch.healthchat.element')];
            // TODO: point at a dedicated HealthChat desktop download page once available.
            default: return [new WebsiteLink("https://app.healthchat.ch")];
        }
    }

    canInterceptMatrixToLinks(platform) {
        // We hand out a custom healthchat:// scheme rather than an https link the OS
        // auto-intercepts on this domain, so always show an explicit "Continue" button
        // (consistent across platforms) instead of jumping to the install screen.
        return false;
    }

    getPreferredWebInstance(link) {
        const idx = trustedWebInstances.indexOf(link.webInstances[this.id])
        return idx === -1 ? undefined : trustedWebInstances[idx];
    }
}
