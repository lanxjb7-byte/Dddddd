#!/usr/bin/env python3
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path("project")
BUNDLE = Path("incoming") / sys.argv[1]
SOURCE = ROOT / "source-files"
APP = ROOT / "app"
JAVA = APP / "src/main/java"
RES = APP / "src/main/res"
ASSETS = APP / "src/main/assets"

if not BUNDLE.is_file():
    raise SystemExit("Source bundle tidak ditemukan")

shutil.rmtree(ROOT, ignore_errors=True)
ROOT.mkdir(parents=True)

import zipfile

with zipfile.ZipFile(BUNDLE) as z:
    names = z.namelist()
    if "codex-source-manifest.json" not in names:
        raise SystemExit("Manifest source bundle tidak ditemukan")
    manifest = json.loads(z.read("codex-source-manifest.json"))

    if manifest.get("format") != "codex-source-bundle-v1":
        raise SystemExit("Format source bundle tidak didukung")

    entries = manifest.get("files", [])
    if not entries or len(entries) > 200:
        raise SystemExit("Jumlah file source tidak valid")

    allowed = re.compile(
        r"\.(java|kt|xml|gradle|kts|properties|png|jpe?g|webp|json|txt|html|css|js|jar|aar)$",
        re.I
    )

    total = 0
    for item in entries:
        name = str(item.get("name", "")).replace("\\", "/")
        parts = Path(name).parts

        if (
            not name or name.startswith("/") or
            any(p in ("", ".", "..") for p in parts) or
            not allowed.search(name)
        ):
            raise SystemExit("Path atau format source tidak valid: " + name)

        archive_name = "source-files/" + name
        if archive_name not in z.namelist():
            raise SystemExit("File tidak ada dalam ZIP: " + archive_name)

        info = z.getinfo(archive_name)
        if info.file_size > 100 * 1024 * 1024:
            raise SystemExit("File terlalu besar: " + name)

        total += info.file_size
        if total > 100 * 1024 * 1024:
            raise SystemExit("Total source melebihi 100 MB")

    for item in entries:
        name = str(item["name"]).replace("\\", "/")
        target = SOURCE / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(z.read("source-files/" + name))

if not any(SOURCE.rglob("*.java")) and not any(SOURCE.rglob("*.kt")):
    raise SystemExit("Minimal satu file Java atau Kotlin diperlukan")

APP_ID = "com.codex.generated"
JAVA.mkdir(parents=True)
RES.mkdir(parents=True)
ASSETS.mkdir(parents=True)

java_files = list(SOURCE.rglob("*.java"))
kt_files = list(SOURCE.rglob("*.kt"))
xml_files = list(SOURCE.rglob("*.xml"))

has_html = any(SOURCE.rglob("*.html"))

# Tentukan package dari source pertama.
first_source = (java_files or kt_files)[0]
source_text = first_source.read_text(errors="replace")
match = re.search(r"(?m)^\s*package\s+([\w.]+)\s*;?", source_text)
package = match.group(1) if match else APP_ID

if not re.fullmatch(r"[A-Za-z_]\w*(\.[A-Za-z_]\w*)*", package):
    raise SystemExit("Nama package Java/Kotlin tidak valid")

package_dir = JAVA.joinpath(*package.split("."))
package_dir.mkdir(parents=True, exist_ok=True)

# Salin source; hindari menimpa file dengan path yang sama.
for src in java_files + kt_files:
    match = re.search(r"(?m)^\s*package\s+([\w.]+)\s*;?", src.read_text(errors="replace"))
    pkg = match.group(1) if match else package
    if not re.fullmatch(r"[A-Za-z_]\w*(\.[A-Za-z_]\w*)*", pkg):
        raise SystemExit("Package tidak valid: " + str(src))
    dest_dir = JAVA.joinpath(*pkg.split("."))
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / src.name
    if dest.exists():
        raise SystemExit("Nama source duplikat: " + src.name)
    shutil.copy2(src, dest)

# Pindahkan XML layout dan resource ke folder res yang sesuai.
for src in xml_files:
    parts = src.parts
    if "res" in parts:
        idx = parts.index("res")
        rel = Path(*parts[idx + 1:])
        if not rel.parts:
            continue
        dest = RES / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)
    elif src.name.lower() != "androidmanifest.xml":
        dest = RES / "xml" / src.name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)

# Salin gambar ke drawable-nodpi, library ke libs, dan web ke assets.
libs = APP / "libs"
libs.mkdir(exist_ok=True)

for src in SOURCE.rglob("*"):
    if not src.is_file():
        continue
    ext = src.suffix.lower()
    if ext in (".png", ".jpg", ".jpeg", ".webp"):
        if "res" in src.parts:
            continue
        dest = RES / "drawable-nodpi" / src.name.lower().replace("-", "_")
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)
    elif ext in (".jar", ".aar"):
        shutil.copy2(src, libs / src.name)
    elif ext in (".html", ".css", ".js", ".json", ".txt"):
        if "res" in src.parts:
            continue
        rel = src.relative_to(SOURCE)
        dest = ASSETS / "www" / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dest)

# Tentukan Activity utama sederhana yang tersedia.
activity_name = None
for src in java_files:
    text = src.read_text(errors="replace")
    if re.search(r"\bclass\s+\w+\s+extends\s+(?:android\.app\.)?Activity\b", text):
        activity_name = src.stem
        break

if not activity_name:
    for src in kt_files:
        text = src.read_text(errors="replace")
        if re.search(r"\bclass\s+\w+[^:\n]*:\s*(?:android\.app\.)?Activity\b", text):
            activity_name = src.stem
            break

if not activity_name:
    activity_name = "MainActivity"
    if kt_files and not java_files:
        (package_dir / "MainActivity.kt").write_text(
            f"""package {package}

import android.app.Activity
import android.os.Bundle
import android.widget.TextView

class MainActivity : Activity() {{
    override fun onCreate(savedInstanceState: Bundle?) {{
        super.onCreate(savedInstanceState)
        val view = TextView(this)
        view.text = "CODEX ACADEMY"
        view.textSize = 24f
        setContentView(view)
    }}
}}
"""
        )
    else:
        (package_dir / "MainActivity.java").write_text(
            f"""package {package};

import android.app.Activity;
import android.os.Bundle;
import android.widget.TextView;

public class MainActivity extends Activity {{
    @Override
    protected void onCreate(Bundle savedInstanceState) {{
        super.onCreate(savedInstanceState);
        TextView view = new TextView(this);
        view.setText("CODEX ACADEMY");
        view.setTextSize(24);
        setContentView(view);
    }}
}}
"""
        )

if has_html:
    html_files = list(SOURCE.rglob("*.html"))
    entry = next(
        (f for f in html_files if f.name.lower() == "index.html"),
        html_files[0]
    )
    web_entry = entry.relative_to(SOURCE).as_posix()

    (package_dir / "CodexWebActivity.java").write_text(
        f"""package {package};

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class CodexWebActivity extends Activity {{
    @Override
    protected void onCreate(Bundle savedInstanceState) {{
        super.onCreate(savedInstanceState);
        WebView webView = new WebView(this);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.setWebViewClient(new WebViewClient());
        setContentView(webView);
        webView.loadUrl("file:///android_asset/www/{web_entry}");
    }}
}}
"""
    )
    activity_name = "CodexWebActivity"


manifest_src = next(
    (p for p in xml_files if p.name.lower() == "androidmanifest.xml"),
    None
)

if manifest_src:
    shutil.copy2(manifest_src, APP / "src/main/AndroidManifest.xml")
else:
    (APP / "src/main/AndroidManifest.xml").write_text(
        f"""<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:theme="@android:style/Theme.Material.Light.NoActionBar"
        android:label="CODEX APP">
        <activity android:name="{package}.{activity_name}"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
"""
    )

if has_html:
    import xml.etree.ElementTree as ET

    android_ns = "http://schemas.android.com/apk/res/android"
    ET.register_namespace("android", android_ns)

    manifest_path = APP / "src/main/AndroidManifest.xml"
    tree = ET.parse(manifest_path)
    root = tree.getroot()
    application = root.find("application")

    if application is None:
        raise SystemExit("Manifest tidak memiliki application")

    for activity in application.findall("activity"):
        for intent in list(activity.findall("intent-filter")):
            actions = [
                node.get("{" + android_ns + "}name")
                for node in intent.findall("action")
            ]
            categories = [
                node.get("{" + android_ns + "}name")
                for node in intent.findall("category")
            ]
            if (
                "android.intent.action.MAIN" in actions
                and "android.intent.category.LAUNCHER" in categories
            ):
                activity.remove(intent)

    web_name = package + ".CodexWebActivity"
    matches = [
        activity for activity in application.findall("activity")
        if activity.get("{" + android_ns + "}name") == web_name
    ]

    web_activity = matches[0] if matches else ET.SubElement(
        application,
        "activity",
        {
            "{" + android_ns + "}name": web_name,
            "{" + android_ns + "}exported": "true"
        }
    )

    for duplicate in matches[1:]:
        application.remove(duplicate)

    web_activity.set("{" + android_ns + "}exported", "true")
    intent = ET.SubElement(web_activity, "intent-filter")
    ET.SubElement(
        intent, "action",
        {"{" + android_ns + "}name": "android.intent.action.MAIN"}
    )
    ET.SubElement(
        intent, "category",
        {"{" + android_ns + "}name": "android.intent.category.LAUNCHER"}
    )
    tree.write(manifest_path, encoding="utf-8", xml_declaration=True)


if not (RES / "values").exists():
    (RES / "values").mkdir(parents=True)

(APP / "src/main/res/values/strings.xml").write_text(
    '<resources><string name="app_name">CODEX APP</string></resources>'
)

(APP / "build.gradle").write_text(
    """plugins {
    id 'com.android.application' version '8.7.3' apply false
}
"""
)

(ROOT / "settings.gradle").write_text(
    """pluginManagement {
    repositories { google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories { google(); mavenCentral() }
}
rootProject.name = 'CodexGenerated'
include ':app'
"""
)

(ROOT / "build.gradle").write_text(
    """plugins {
    id 'com.android.application' version '8.7.3' apply false
    id 'org.jetbrains.kotlin.android' version '2.0.21' apply false
}
"""
)

kotlin_plugin = (
    "    id 'org.jetbrains.kotlin.android'\n"
    if kt_files else ""
)

(APP / "build.gradle").write_text(
    f"""plugins {{
    id 'com.android.application'
{kotlin_plugin}}}

android {{
    namespace '{package}'
    compileSdk 35

    defaultConfig {{
        applicationId '{package}'
        minSdk 23
        targetSdk 35
        versionCode 1
        versionName '1.0'
    }}
}}

dependencies {{
    implementation fileTree(dir: 'libs', include: ['*.jar', '*.aar'])
}}
"""
)

(ROOT / "gradle.properties").write_text(
    "org.gradle.jvmargs=-Xmx2g -Dfile.encoding=UTF-8\n"
    "android.useAndroidX=true\n"
)

print("SOURCE PROJECT BERHASIL DIBUAT")
print("Package:", package)
print("Activity:", activity_name)
print("Java:", len(java_files), "| Kotlin:", len(kt_files))
print("HTML/Web assets:", has_html)
