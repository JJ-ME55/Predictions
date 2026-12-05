#!/usr/bin/env bash
# Rough cut: title cards + recorded segments + captions -> out/evens-roughcut.mp4
set -e
cd "$(dirname "$0")/.."
V=out/video; S=out/seg; mkdir -p "$S"
W=780; H=1688; FPS=30
BIG="public/fonts/BigShoulders-800.ttf"; TXT="out/fonts/arialbd.ttf"; TXTR="out/fonts/arial.ttf"
BG=0x0f1620; FG=0xe8ecf2; LIVE=0xff8c1a; DIM=0xaab5c5
ENC=(-c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -r $FPS -an)

# card <name> <seconds> <headline> <sub>. Backslash-n splits lines; one drawtext per line,
# since this ffmpeg draws the newline glyph when a text file holds several lines.
card() {
  local f="" y=$(( H/2 - 300 )) i=0 line
  while IFS= read -r line; do
    printf '%s' "$line" > "$S/$1.h$i.txt"
    f="${f}drawtext=fontfile=$BIG:textfile=$S/$1.h$i.txt:fontcolor=$FG:fontsize=120:x=60:y=$y,"
    y=$(( y + 118 )); i=$(( i + 1 ))
  done < <(printf '%b
' "$3")
  y=$(( y + 50 )); i=0
  while IFS= read -r line; do
    printf '%s' "$line" > "$S/$1.s$i.txt"
    f="${f}drawtext=fontfile=$TXTR:textfile=$S/$1.s$i.txt:fontcolor=$DIM:fontsize=34:x=60:y=$y,"
    y=$(( y + 48 )); i=$(( i + 1 ))
  done < <(printf '%b
' "$4")
  ffmpeg -v error -y -f lavfi -i "color=c=$BG:s=${W}x${H}:d=$2:r=$FPS" -vf "${f%,}" "${ENC[@]}" "$S/$1.mp4"
}

# clip <name> <source.webm> <trim-start> <caption1> [caption2]
clip() {
  printf '%s' "$4" > "$S/$1.c1.txt"; printf '%s' "$5" > "$S/$1.c2.txt"
  local cap="drawtext=fontfile=$TXT:textfile=$S/$1.c1.txt:fontcolor=$FG:fontsize=38:box=1:boxcolor=0x0f1620@0.82:boxborderw=22:x=48:y=h-240:enable='between(t,0.6,30)'"
  if [ -n "$5" ]; then cap="$cap,drawtext=fontfile=$TXT:textfile=$S/$1.c2.txt:fontcolor=$LIVE:fontsize=34:box=1:boxcolor=0x0f1620@0.82:boxborderw=18:x=48:y=h-150:enable='gte(t,4)'"; fi
  ffmpeg -v error -y -ss "$3" -i "$V/$2" -vf "scale=$W:$H,setsar=1,$cap" "${ENC[@]}" "$S/$1.mp4"
}

# still <name> <png> <seconds> <caption>
still() {
  printf '%s' "$4" > "$S/$1.c1.txt"
  ffmpeg -v error -y -loop 1 -i "$2" -t "$3" \
    -vf "scale=$W:-2,pad=$W:$H:0:(oh-ih)/2:color=$BG,drawtext=fontfile=$TXT:textfile=$S/$1.c1.txt:fontcolor=$FG:fontsize=38:box=1:boxcolor=0x0f1620@0.82:boxborderw=22:x=48:y=h-240" \
    "${ENC[@]}" "$S/$1.mp4"
}

card 00-th-a 4 "TALKING\nHEAD A" "Cold open, 12 seconds. Record on your phone."
card 00-problem 5 "PREDICTION\nMARKETS HAVE\nLIQUIDITY.\nFANS HAVE A\nSATURDAY." "No fixture list, no team colours, no slip.
Until now."
clip 01 01-favourites.webm 0 "First visit: pick your leagues." "18 leagues across six sports."
clip 02 02-board.webm 0.8 "Every game Jupiter prices, soonest first." "Sport, then league, like the apps fans use."
clip 03 03-chaos.webm 2.5 "Chaos mode. One game per card." "Right backs that side. Up skips. \$5 a swipe."
clip 04a 04-trade-amount.webm 0 "A real order from \$5." ""
clip 04b 04-trade-review.webm 0 "Jupiter quotes it. You pay \$5.00, all in." "Won't fill above 64c. Your wallet signs."
clip 04c 04-trade-done.webm 0 "Filled on Solana mainnet." ""
clip 05 05-combo.webm 3.5 "Combo slip: three legs, one signature." "Jupiter settles the combo."
still 06a out/cards/single.png 4 "Share it. It lands as a card."
clip 06b 06-share-page.webm 0 "Your mate taps it. Back either side." "No app, no sign-up, no wallet to look."
still 06c out/cards/combo.png 3 "Combos share too."
clip 07 07-picks-live.webm 0 "Live score next to your money." "Cash out any time the market is open."
card 00-th-b 4 "TALKING\nHEAD B" "Why I built it, 35 seconds."
card 00-built 6 "BUILT\n1-5 DEC" "Swipe feed, combos, trade flow, 18 leagues,\nshare cards, SOL to USDC swap.\n\nNext: follow bettors, leaderboard, more markets."
card 00-end 4 "EVENS" "gameday-sigma.vercel.app\nJupiter Prediction on Solana. Not available in the US."

printf "file '%s'\n" 00-th-a.mp4 00-problem.mp4 01.mp4 02.mp4 03.mp4 04a.mp4 04b.mp4 04c.mp4 05.mp4 06a.mp4 06b.mp4 06c.mp4 07.mp4 00-th-b.mp4 00-built.mp4 00-end.mp4 > "$S/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$S/list.txt" -c copy out/evens-roughcut.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 out/evens-roughcut.mp4
