# 開発手順書

## プロジェクト概要

**custom-broadcast-dashboard** は、YouTube ライブ配信と LiveShell W デバイスを統合管理する Windows 向け Electron デスクトップアプリです。

- **フロントエンド**: React 19 + TypeScript + Vite + Tailwind CSS
- **バックエンド (Electronメインプロセス)**: TypeScript + Node.js
- **外部連携**: YouTube Data API v3 (OAuth2)、LiveShell W (gRPC-Web)

---

## 環境構築

### 前提条件

| ツール | 推奨バージョン |
|--------|----------------|
| Node.js | 20.x 以上 |
| npm | 10.x 以上 |
| Git | 任意 |
| Electron | 40.x (package.json で管理) |

### セットアップ手順

```bash
# 1. リポジトリをクローン
git clone <リポジトリURL>
cd custom-broadcast-dashboard

# 2. 依存パッケージをインストール
npm install
```

---

## YouTube API 認証情報の設定

`electron/youtube-api.ts` の以下の定数に、Google Cloud Console で発行した OAuth2 クライアント情報を設定します。

```typescript
const CLIENT_ID = 'YOUR_CLIENT_ID';
const CLIENT_SECRET = 'YOUR_CLIENT_SECRET';
```

> **重要**: これらの値は Git にコミットしないでください。`.gitignore` への追加、または設定画面 (Settings) からの入力を推奨します。

### Google Cloud Console での設定

1. [Google Cloud Console](https://console.cloud.google.com/) でプロジェクトを作成
2. **YouTube Data API v3** を有効化
3. OAuth 2.0 クライアント ID を作成 (種類: **デスクトップ アプリ**)
4. リダイレクト URI に `http://localhost:3999` を追加

---

## 開発サーバーの起動

### フロントエンドのみ (Vite Dev Server)

```bash
npm run dev
```

ブラウザで `http://localhost:5173` が開きます。Electron なしで UI の確認のみ行う場合に使用します。

### Electron アプリとして起動

```bash
npm run electron:start
```

内部で `build:electron` → `electron .` を実行します。  
フロントエンドは `VITE_DEV_SERVER_URL` 経由で HMR が有効な状態で接続されます。

---

## ディレクトリ構成

```
custom-broadcast-dashboard/
├── electron/               # Electron メインプロセス
│   ├── main.ts             # エントリポイント・BrowserWindow 生成
│   ├── preload.ts          # IPC ブリッジ (contextBridge)
│   ├── youtube-api.ts      # YouTube API / OAuth2 処理
│   └── liveshell-api.ts    # LiveShell W gRPC-Web 制御
├── src/                    # React レンダラープロセス
│   ├── components/
│   │   ├── Dashboard.tsx   # メイン配信操作画面
│   │   └── Settings.tsx    # 設定画面
│   ├── types/
│   │   └── electron.d.ts   # IPC 型定義
│   ├── App.tsx
│   └── main.tsx
├── public/                 # 静的アセット (アイコン等)
├── dist/                   # Vite ビルド出力 (自動生成)
├── dist-electron/          # Electron ビルド出力 (自動生成)
└── release/                # electron-builder パッケージ出力 (自動生成)
```

---

## IPC 通信

レンダラー ↔ メインプロセス間の通信は `ipcMain.handle` / `ipcRenderer.invoke` で行います。

| チャネル名 | 処理 |
|-----------|------|
| `youtube:login` | OAuth2 ログインフロー開始 |
| `youtube:is-authenticated` | 認証済みか確認 |
| `youtube:create-broadcast` | ブロードキャスト作成/更新 |
| `youtube:end-broadcast` | ブロードキャスト終了 |
| `youtube:list-streams` | ストリーム一覧取得 |
| `liveshell:check-status` | LiveShell W 接続確認 |
| `liveshell:start-streaming` | 配信開始 |
| `liveshell:stop-streaming` | 配信停止 |
| `config:load` | 設定読み込み |
| `config:save` | 設定保存 |

---

## 設定ファイル

アプリの設定とトークンは `%APPDATA%\.custom-broadcast-dashboard\` に保存されます。

| ファイル | 内容 |
|---------|------|
| `config.json` | OAuth クライアント ID/Secret、LiveShell IP、固定ストリーム ID |
| `tokens.json` | YouTube OAuth2 アクセストークン / リフレッシュトークン |

---

## Lint チェック

```bash
npm run lint
```

ESLint + TypeScript ESLint で静的解析を実行します。

---

## TypeScript コンパイル確認

```bash
# レンダラー (src/)
npx tsc -b

# Electron メインプロセス (electron/)
npx tsc -p tsconfig.electron.json
```

