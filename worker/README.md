# アカウントサービス（account.jimlin.me）

Jim の各サイトで共通に使うアカウントです。ユーザー名 + パスワードで、学習の進捗はサイトごとに分けて保存します。Cloudflare Worker + D1 で動き、Jim 個人の Cloudflare アカウントにデプロイされています。コードは当面 Ohmwork のリポジトリに置き、2 つ目のサイトをつなぐときに独立したリポジトリへ分けます。ドメインと API は変わらないので、リポジトリを分けてもユーザーには影響しません。

- **アカウントセンター**（`https://account.jimlin.me`）：ログイン、新規登録、パスワード変更のページはここにあります。**パスワードはここでしか入力されず**、各サイトには渡りません。ログイン状態は、アカウントセンター自身の HttpOnly Cookie に保存されます。
- **シングルサインオン**：サイトは訪問者をアカウントセンターへ送り、ログイン後、ワンタイムの認証情報を付けてサイトに戻します。サイトはそれを自分のセッションに交換します。すでにアカウントセンターにログインしている人は、別のサイトで「ログイン」を押しても、「xxx として続ける」を 1 回押すだけで済み、パスワードの再入力は不要です。
- **サイト向け API**（`/v1/*`）：サイトは自分の Bearer トークンで自分の進捗を読み書きします。ほかのサイトのデータは読めません。

メールアドレスは使わないので、パスワードを忘れると復元できません。この点は登録ページでユーザーに案内しています。将来 GitHub などの外部ログインを足すときは、`identities` テーブルを 1 つ追加すれば済みます。`users` テーブルのユーザー名とパスワードは、もともと空にできるようになっています。

## 新しいサイトをつなぐ

1. `wrangler.toml` に登録を 1 ブロック追加し、`npx wrangler deploy` を実行します。

   ```toml
   [vars.APPS.my-site]           # app id：英小文字で始まり、2〜32 文字の英小文字・数字・ハイフン
   name = "私のサイト"            # アカウントセンターのページに表示される名前
   origins = ["https://my-site.linjiejim.com"]
   ```

2. サイトのフロントエンドを、次の流れに沿ってログインに対応させます（Ohmwork の実装は `src/auth/` にあり、そのまま真似できます）。

### ログインの流れ（OAuth の認可コード + PKCE を簡略化したもの）

1. `code_verifier`（43〜128 文字の URL セーフなランダム文字列）と `state`（16〜128 文字）を生成して `sessionStorage` に保存します。`code_challenge = base64url(SHA-256(code_verifier))` です。
2. ページ全体を次の URL に遷移させます。

   ```
   https://account.jimlin.me/authorize?app=<app id>&redirect_uri=<現在のページのアドレス（# を含めない）>&state=<state>&code_challenge=<challenge>&code_challenge_method=S256
   ```

   `redirect_uri` のオリジンは、このサイトに登録した `origins` に含まれている必要があります。含まれていなければ、アカウントセンターはそのまま拒否し、遷移しません。
3. ログインが終わると `redirect_uri#acct_code=<code>&acct_state=<state>` に戻ってきます。まず `acct_state` が自分で保存した値と一致するか確認し、一致しなければ破棄します（他人が自分のログイン認証情報をあなたに押し付けるのを防ぎます）。そのあと、アドレスの `#…` を消します。
4. 60 秒以内に、認証情報をセッションに交換します。

   ```http
   POST /v1/token
   Content-Type: application/json

   {"app": "<app id>", "code": "<code>", "code_verifier": "<verifier>", "redirect_uri": "<手順 2 の redirect_uri>"}
   ```

   `{ token, user: { id, username, createdAt }, progress: { done, updatedAt } }` が返ります。認証情報は 1 回しか使えません。

### サイト向け API

どれも `Authorization: Bearer <token>` を付けます。そのトークンが属するサイトのデータだけを読み書きできます。

| API | 用途 |
| --- | --- |
| `GET /v1/me` | 現在のユーザーと、このサイトの進捗。セッションの期限が半分過ぎると、自動で 30 日に延長される |
| `POST /v1/logout` | このサイトのセッションを破棄する |
| `GET /v1/progress` | 進捗 `{ done: { <key>: <完了時刻（ミリ秒）> }, updatedAt }` |
| `POST /v1/progress/merge` | `{ done }`：ローカルの進捗を統合する（和集合をとり、同じ項目は早いほうの時刻を残す）。ログイン後の最初の同期に使う |
| `PATCH /v1/progress` | `{ changes: { <key>: <時刻> \| true \| null } }`：項目ごとに設定または消去する |

進捗の key は、英小文字か数字で始まり、最大 128 文字の英小文字・数字・`.` `_` `/` `-` です。1 サイトにつき 1 人 1000 項目までです。

ログアウトするときは、サイトがまず `POST /v1/logout` を呼び、そのあとページ全体を `https://account.jimlin.me/logout?app=<app id>&return_to=<戻り先>` に遷移させて、アカウントセンターからもログアウトします。共用の PC で、次の人が「xxx として続ける」を押してしまうのを防ぐためです。

## ローカルで動かす

```bash
npm run dev:worker   # リポジトリのルートで実行：http://127.0.0.1:8787、SQLite は .worker.sqlite に保存される
```

サイトの登録は、環境変数 `APPS`（JSON）で上書きできます。既定では `ohmwork`（`http://localhost:5273`）だけが登録されています。

## デプロイ

手順は `wrangler.toml` の冒頭に書いてあります。データベースのテーブルを作るスクリプトは `migrations/` にあります。
