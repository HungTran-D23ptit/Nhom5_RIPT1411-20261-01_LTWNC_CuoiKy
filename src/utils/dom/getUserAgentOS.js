import invariant from "tiny-invariant";

export function getUserAgentOS(navigator = window?.navigator) {
    invariant(navigator, "navigator is required");

    const { userAgent: ua, platform } = navigator;

    const osPatterns = [
        { name: "Android", pattern: /Android/i },
        { name: "iOS", pattern: /iPhone|iPad|iPod/i },
        { name: "Windows", pattern: /Win/i },
        { name: "Mac", pattern: /Mac/i },
        { name: "Chrome OS", pattern: /CrOS/i },
        { name: "Linux", pattern: /Linux/i },
        { name: "HarmonyOS", pattern: /HUAWEI/i },
        { name: "Ubuntu", pattern: /Ubuntu/i },
        { name: "Debian", pattern: /Debian/i },
        { name: "Fedora", pattern: /Fedora/i },
        { name: "OpenSUSE", pattern: /openSUSE/i },
        { name: "CentOS", pattern: /CentOS/i },
        { name: "Red Hat", pattern: /Red Hat/i },
        { name: "BSD", pattern: /BSD/i },
        { name: "AIX", pattern: /AIX/i },
        { name: "Solaris", pattern: /Solaris|SunOS/i },
        { name: "Windows Phone", pattern: /Windows Phone/i },
        { name: "BlackBerry", pattern: /BlackBerry|BB/i },
        { name: "Symbian", pattern: /Symbian/i },
        { name: "Tizen", pattern: /Tizen/i },
        { name: "Firefox OS", pattern: /Firefox OS/i },
        { name: "WebOS", pattern: /webOS/i },
        { name: "KaiOS", pattern: /KaiOS/i }
    ];

    for (const { name, pattern } of osPatterns) {
        if (pattern.test(ua) || pattern.test(platform)) {
            return name;
        }
    }

    return 'unknown';
}
