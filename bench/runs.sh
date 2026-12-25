run(){ BTR=$BTR BF=$1 BT="$2" BU=$3 BS="$4" timeout 420 node_modules/electron/dist/electron.exe . 2>&1 | grep -vE "ERROR:|WARNING:|^$" | head -260; }
run new.html "NEW first start" a ""
run new.html "NEW second start" a ""
export BTR=1; run dev.html "NEW traced first" c ""
