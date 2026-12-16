import { typeTableDetailsIds, routeByBrowserLanguage } from "@tai-kun/blume-integrations";
import { defineConfig } from "blume";
import { filesystem, githubReleases } from "blume/sources";

const PROJECT_NAME = "ninja-promise";
const GITHUB_REPO = "ninja-promise";
const GITHUB_OWNER = "tai-kun";

export default defineConfig({
  integrations: [typeTableDetailsIds(), routeByBrowserLanguage()],

  title: PROJECT_NAME,
  description:
    "非同期処理の状態を同期的に参照できる Promise ライクなクラス ninja-promise の公式ドキュメントです。",

  github: {
    dir: "website",
    repo: GITHUB_REPO,
    owner: GITHUB_OWNER,
  },

  agents: {
    skills: "../skills",
    llmsTxt: {
      details:
        "非同期処理の状態を同期的に確認したいときや、NinjaPromise の API と挙動を確認したいときに参照してください。",
    },
  },

  content: {
    sources: [
      filesystem(),
      githubReleases({
        repo: GITHUB_REPO,
        owner: GITHUB_OWNER,
        prefix: "changelog",
      }),
    ],
  },
  deployment: {
    base: `/${GITHUB_REPO}`,
    site: `https://${GITHUB_OWNER}.github.io`,
  },

  i18n: {
    locales: [
      {
        code: "ja",
        label: "日本語",
      },
      {
        code: "en",
        label: "English",
      },
    ],
    defaultLocale: "ja",
  },
  navigation: {
    repo: `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`,
    tabs: [
      {
        path: "/",
        label: {
          en: "Documents",
          ja: "ドキュメント",
        },
      },
      {
        path: "/changelog",
        label: {
          en: "Changelog",
          ja: "変更履歴",
        },
      },
    ],
  },
});
