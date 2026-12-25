run(){ BTR=$BTR BF=$1 BT="$2" BU=$3 BS="$4" timeout 420 node_modules/electron/dist/electron.exe . 2>&1 | grep -vE "ERROR:|WARNING:|^$" | head -260; }
export BTR=1; run dev.html "trace first" a ""
