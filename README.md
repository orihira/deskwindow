# DeskWindow Web Tracker

これは試作版。GitHub Pages上のSafariカメラで固定したマーカーを読み、PCのUnityへUDPで視点を送る。ARKitの世界追跡やLiDARは使わない。マーカーが見えなくなると送信が止まる。精度はカメラの画角推定と印刷状態に依存する。実機での検証はまだ。

## 公開

GitHubリポジトリに index.html、tracker.js、ui.js、style.css、marker.svg を置き、Settings → Pages で対象ブランチのルートを公開する。relay.py、秘密鍵、トークンは公開しない。公開URLが https://NAME.github.io/REPO/ なら中継の origin は https://NAME.github.io。

## PC

Python 3 と cryptography が必要。PowerShellでこのフォルダに移動して `python -m pip install cryptography` を実行する。PCのWi-FiのIPv4を ipconfig で調べ、例えば次のように起動する。

`python relay.py --ip 192.168.1.10 --origin https://NAME.github.io`

初回に relay-cert.cer、relay-key.pem、relay-token.txt などが生成される。証明書はローカルHTTPS用。iPhoneで自分のPCの relay-cert.cer を安全に転送してインストールし、設定 → 一般 → 情報 → 証明書信頼設定で明示的に信頼する必要がある。IPが変わると証明書の作り直しが必要。秘密鍵とトークンは共有しない。Windowsのファイアウォールで許可が必要ならプライベートネットワークのみに限定する。

## iPhone

PCと同じWi-FiでPagesのHTTPS URLをSafariで開く。PC中継URLに https://192.168.1.10:8765 のように入力し、relay-token.txt の内容を中継キーに入力する。カメラ開始を押す。Safariのローカルネットワーク許可が出たら許可する。

marker.svg を白い余白ごと印刷し、実際の外側の幅を測ってcm欄に入れる。マーカーは動かない場所に固定し、背面カメラから見えるようにする。正面画面の枠中央の基準位置でカメラをマーカーに向け①を押し、天板画面の枠中央で同様に②を押す。正面から天板への水平成分を箱の奥行きとして使う。2点は水平に5cm以上離す。Unity側のキャリブレーションと同じ順序・位置で記録する。緑の輪郭は検出候補の表示。暗い背景や他の黒い物体を避ける。動かす間もマーカーを映し続ける。

Unity/Windows版の既定UDPポート9000へ中継する。ポートを変更している場合は relay.py の送信先を変更する。

## 制限

簡易輪郭検出のため別の黒い四角を誤検出することがある。画面向きやカメラ内部パラメータの誤差で位置がずれる可能性がある。実機で位置の符号・軸・遅延を確認して調整する必要がある。マーカーを固定できない場合や広い範囲を移動する場合はネイティブARKit版の方が適している。

## 自動再生
今回のWindows版と組み合わせると、有効な追跡データの初回受信でダンスが始まる。ブラウザ版はマーカーを映し続けてね。実機動作は未検証。

## UIについて
iPhone向けにシステムフォント、ライト・ダーク表示、セーフエリア、カメラ状態と校正進捗を追加した。向きセンサーは権限の有無を確認できるが、現在の位置推定には使っていない。Safariの通常のWeb APIからLiDARの深度データやARKitの世界座標は直接取得できない。実機での表示と追跡は未確認。
