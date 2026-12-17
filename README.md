# 姊姊會好好愛你的

**[直接遊玩完整版](https://mangnuo-after-school.alertbook16385.chatgpt.site/)**　·　[下載原始碼 ZIP](https://github.com/waterouo0927/galgame-project/archive/refs/heads/main.zip)

用手機或電腦瀏覽器直接開啟遊戲，點「開始遊戲」後播放配樂。存檔和結局成就保存在當前瀏覽器。線上版由雲端服務提供，遊玩時不必啟動電腦、安裝 Node.js 或連到同一個 Wi-Fi。

## 程式導覽

| 檔案 | 功能 |
| --- | --- |
| `index.html`、`style.css` | 標題、對話框、手機版配置與成就通知 |
| `data/episode.json`、`data/credits.json` | 芒糯的劇本、選項和製作名單 |
| `js/story.js`、`js/engine.js` | 編譯劇情、累積選擇、決定結局與讀取舊存檔 |
| `js/main.js`、`js/stage.js` | 操作、轉場、立繪與場景預載 |
| `js/bgm.js`、`js/tracks.js` | 情境選曲、音量、交叉淡化及介面音效 |
| `server.mjs`、`tools/vault.mjs` | 本機伺服器與素材保護 |
| `tools/build-cloud.mjs`、`tools/cloud-worker.js` | 打包網頁和雲端素材讀取服務 |
| `test/story.test.mjs` | 4,608 種選擇組合、讀檔、分流和加密檢查 |

執行 `node tools/build-cloud.mjs` 可從目前程式產生 `dist/server/index.js`。線上服務透過私有 R2 儲存空間 `BUCKET` 和伺服器機密 `VN_MEDIA_KEY` 讀取加密的合成場景及播放版配樂。原始素材、儲存空間內容和金鑰不隨程式碼提供。更新 GitHub 後需另外重新發布線上版。

## 電腦與協作預覽

使用 Node.js 20 以上，免安裝套件。Windows 雙擊 `Play.cmd`，其他平台在專案根目錄執行 `node server.mjs`，開啟顯示的網址。遊玩時保留啟動視窗。預設網址為 `http://127.0.0.1:5500/`，連接埠被佔用時自動順延。

GitHub 版本不含私人影音素材庫。沒有素材庫時會自動開啟文字預覽，仍可測試選項、存讀檔、轉場和成就。用 VS Code 修改 `data/episode.json` 或 `data/credits.json`，存檔後重新整理。若新增動畫或改變場景組合，請讓持有素材的組員重新封裝並重啟服務。提交前可執行 `node --test test/story.test.mjs`。

## 手機在私人區網測試未發布的修改

1. 電腦和手機連至相同的可信任私人區域網路。電腦也能以網路線接同一台路由器。
2. 電腦雙擊 `Mobile.cmd` 或執行 `node server.mjs --mobile`。若 Windows 詢問防火牆權限，只在信任的私人網路允許。
3. 手機用 Safari 或 Chrome 輸入視窗內完整的 http 網址，包含連接埠及隨機路徑。請勿公開轉貼，區網模式使用 HTTP，請避免在公共網路使用。
4. 關閉啟動視窗就會停止分享，每次啟動會換新路徑。存檔依瀏覽器、主機和連接埠分開。訪客 Wi-Fi 或校園網路若隔離裝置，請改用可互連的私人網路。

手機會顯示主機對應的版本。要看完整影音，請從已設定素材庫的電腦啟動。一般 `Play.cmd` 只開放本機連線。

若電腦只有校園網路位址，可在 Windows「設定 → 網路和網際網路 → 行動熱點」開啟 Wi-Fi 分享，手機連上該熱點後再執行 `Mobile.cmd`。[微軟行動熱點說明](https://support.microsoft.com/zh-tw/windows/experience/connectivity-networking/use-your-windows-device-as-a-mobile-hotspot)

## 填寫片尾名單

用 VS Code 開啟 `data/credits.json`，把各職位右邊的「待填」改成名字。保留雙引號和逗號。存檔後重新整理遊戲。三個結局共用這份名單。

芒糯的故事共有十一個選擇節點。每次選擇累積一次「默默照顧」、「說出心意」或「一起玩」的傾向。次數最多的傾向決定結局，並列時採用最早出現的那一種。房間與杯墊的選擇也會改變稍後的對話。

建議從頭開始體驗新增段落。之前版本的存檔會優先尋找同一句話，已改寫的段落會從該段開頭繼續。讀檔和快轉會略過轉場，裝置開啟減少動態效果時也會略過。

看完最後一句進入名單時，標題和片尾的計數會更新，每種結局的成就只會彈出一次。舊版的結局計數保留，重看可獲得新版成就。解鎖紀錄和存檔分開。換瀏覽器、換連接埠或清除網站資料會影響紀錄。

## 編輯劇本

使用 `data/episode.json`。每列是一句，純文字會延續同場表情。舊版 `data/script.json` 為歷史稿，遊戲不讀取它。

| 欄位 | 用法 |
| --- | --- |
| place | 校門、花圃、小路、玄關、房間、客廳 |
| face | 微笑、緊張、開心、驚訝、苦笑 |
| who | 預設 01，02 代表學弟，女主會變暗。也可以寫媽媽或門鈴。 |
| move | 遲疑、走近、退步，只影響當句 |
| bounce | 設成 true 會輕彈兩次，省略就靜止 |
| shake | 設成 true 會短暫震動畫面 |
| options | 每個選項用 label 顯示文字，用 next 接到下一個節點 |
| route | 選項與結局使用相同的代號 care、say 或 play。最後一段回應的 next 填 ending，依十一次選擇分流 |
| next | 可直接填下一段代號，也可用選項 id 對應不同段落，並以 default 指定舊存檔未經過該選項時的段落 |
| fade | 進入該段時淡至黑幕再淡入，數值為單邊毫秒數，例 610。省略時直接接續對話 |
| achievement | 結局專屬的成就名稱 |
| music | 每個節點的配樂代號，沿用相同代號會繼續播放 |

一般靜態伺服器可預覽文字與選項。新增場景、表情或動作組合時，在原畫電腦上用 Node.js 20 以上與 FFmpeg 執行 `node tools/pack.mjs --missing`，再重新啟動遊戲。更換原畫後用 `node tools/pack.mjs` 完整重建。預設從下載資料夾讀取圖檔，也可傳入原圖目錄。執行 `node --test test/story.test.mjs` 可確認劇情分支與加密測試。

## 音樂及素材保護

| 代號 | 使用時機 | 曲名 | 作者 |
| --- | --- | --- | --- |
| school | 放學、地圖結局 | [放課後の夕空](https://amachamusic.chagasi.com/music_houkagonoyuzora.html) | 甘茶 |
| home | 到家、準備點心 | [夕暮れのキャンパス](https://amachamusic.chagasi.com/music_yuugurenocampus.html) | 甘茶 |
| dusk | 沙發旁的安靜時光 | [夕暮れ時の切なさは](https://amachamusic.chagasi.com/music_yuuguredoki.html) | 甘茶 |
| promise | 想起轉角、期待結局 | [ピアノ19](https://maou.audio/bgm_piano19/) | 森田交一 |
| secret | 秘密結局 | [ピアノ20](https://maou.audio/bgm_piano20/) | 森田交一 |

曲目切換時用 1.6 秒交叉淡化，片尾延續結局曲，回標題時淡出。點擊、滑過與成就音效由瀏覽器即時產生，音量可在設定一起調整。成就保存在本機，不連接 Steam。

[甘茶の音楽工房條款](https://amachamusic.chagasi.com/terms.html)與[魔王魂條款](https://maou.audio/rule/)允許用於商用遊戲，著作權仍屬原作者。禁止冒稱自作、單獨轉發或出售音樂。甘茶禁止直接連結音檔、登錄 Content ID 或 JASRAC 等管理團體。參賽時請確認主辦方不要求轉讓作品著作權。魔王魂禁止 AI 改編與訓練。發布前請再確認官方條款。

配樂與美術共用同一套加密保護。請保留素材庫的 `scenes/music-*.bin` 及其對應的金鑰。建立美術素材庫後，執行 `node tools/music.mjs` 即可從下載區重新封裝五首 MP3，也可以在指令後加上來源資料夾路徑。檔名和播放音量在 `js/tracks.js`。請勿把下載區音檔交給編輯者。遊戲播放時，瀏覽器會收到解密的音樂，仍可被擷取或錄音。

原圖保留在下載區。本機遊戲只使用 `%LOCALAPPDATA%\AfterSchoolVN` 內的合成畫面，採用 [AES-256-GCM](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)，金鑰由目前帳號的 [Windows DPAPI](https://learn.microsoft.com/en-us/windows/win32/api/dpapi/nf-dpapi-cryptprotectdata) 保護。分享前端時只需交付 `index.html`、`style.css`、`js/`、`data/credits.json` 與 `data/episode.json`。保管好原圖、素材庫、Windows 帳號和伺服器執行權限。能看到畫面的人仍能截圖或擷取合成內容。

若要在其他主機部署，請在可信任的建置環境以獨立的 `GALGAME_VAULT` 路徑及秘密管理服務注入的 `GALGAME_ASSET_KEY` 重新打包。金鑰為隨機 32 位元組，格式為 64 個十六進位字元。主機使用同一把金鑰和產生的 scenes 目錄，設定 `GALGAME_ORIGIN` 為對外 HTTPS 來源且不含結尾斜線，在保留 Host 的反向代理後啟動 `node server.mjs`。原圖及本機的 owner.dpapi 都不需上傳。
