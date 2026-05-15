# リリース手順書

## リリース成果物

electron-builder によって `release/` ディレクトリに以下が生成されます。

| ファイル | 種類 |
|---------|------|
| `LiveShell W Streaming App Setup X.X.X.exe` | NSIS インストーラー |
| `LiveShell W Streaming App X.X.X.exe` | ポータブル版 (インストール不要) |

---

## 事前チェックリスト

リリース作業を始める前に以下を確認してください。

- [ ] `main` ブランチが最新の状態である
- [ ] `npm run lint` がエラーなく通る
- [ ] 動作確認済み (開発環境での手動テスト)
- [ ] `package.json` のバージョン番号が更新されている
- [ ] `electron/youtube-api.ts` の `CLIENT_ID` / `CLIENT_SECRET` が空または環境変数参照になっている

---

## バージョン番号の更新

`package.json` の `version` フィールドを [セマンティックバージョニング](https://semver.org/lang/ja/) に従って更新します。

```json
{
  "version": "1.2.0"
}
```

| 種別 | バージョンの上げ方 | 例 |
|------|------------------|----|
| バグ修正 | パッチ (`x.x.X`) | `1.0.0` → `1.0.1` |
| 機能追加 (後方互換) | マイナー (`x.X.x`) | `1.0.0` → `1.1.0` |
| 破壊的変更 | メジャー (`X.x.x`) | `1.0.0` → `2.0.0` |

---

## ビルド手順

### リリースビルド (推奨)

```bash
npm run release
```

このコマンド一つで以下をすべて実行します。

1. `dist/` `dist-electron/` `release/` を削除 (クリーン)
2. React フロントエンドをビルド (`tsc -b && vite build`)
3. Electron メインプロセスをビルド (`tsc -p tsconfig.electron.json`)
4. electron-builder でインストーラーを生成

完了後、`release/` ディレクトリに `.exe` ファイルが生成されます。

### 個別スクリプト (参考)

| コマンド | 処理 |
|---------|------|
| `npm run clean` | ビルド成果物を削除 |
| `npm run build:renderer` | React フロントエンドのみビルド |
| `npm run build:electron` | Electron メインプロセスのみビルド |
| `npm run build` | renderer + electron をビルド (パッケージングなし) |
| `npm run package` | クリーンなしでビルド + パッケージング |

---

## 動作確認

### インストーラー版

1. `release/LiveShell W Streaming App Setup X.X.X.exe` を実行
2. インストールウィザードに従いインストール
3. スタートメニューまたはデスクトップのショートカットから起動
4. 以下を確認:
   - [ ] アプリが正常に起動する
   - [ ] Settings 画面で設定を保存できる
   - [ ] YouTube OAuth2 ログインが完了する
   - [ ] LiveShell W の IP を入力して接続確認ができる
   - [ ] ブロードキャスト作成・終了ができる

### ポータブル版

1. `release/LiveShell W Streaming App X.X.X.exe` をそのまま実行
2. 同様の動作確認を行う

---

## リリース後の作業

### Git タグを打つ

```bash
git tag v1.2.0
git push origin v1.2.0
```

### リリースノートの記載 (任意)

GitHub Releases を使用している場合:

```bash
gh release create v1.2.0 \
  "release/LiveShell W Streaming App Setup 1.2.0.exe" \
  "release/LiveShell W Streaming App 1.2.0.exe" \
  --title "v1.2.0" \
  --notes "変更内容をここに記載"
```

---

## トラブルシューティング

### ビルドエラー: `electron-builder` が失敗する

```
Error: Cannot find module ...
```

→ `node_modules` を再インストールします。

```bash
Remove-Item -Recurse -Force node_modules
npm install
```

### アプリ起動時に白画面になる

→ `dist/index.html` が存在するか確認します。`npm run build:renderer` を再実行してください。

### YouTube 認証が通らない

→ Google Cloud Console で OAuth クライアントの **リダイレクト URI** に `http://localhost:3999` が登録されているか確認します。

### LiveShell W に接続できない

→ LiveShell W と PC が同じネットワーク上にあること、および IP アドレスが正しいことを確認します。  
LiveShell W の Web API が有効になっていない場合は、デバイス側の設定を確認してください。

---

## リリースチェックリスト (最終確認)

- [ ] `package.json` バージョンが正しい
- [ ] インストーラーと ポータブル版の両方が `release/` に存在する
- [ ] インストーラー版での動作確認済み
- [ ] ポータブル版での動作確認済み
- [ ] Git タグを打った
- [ ] (任意) GitHub Releases にアップロードした
