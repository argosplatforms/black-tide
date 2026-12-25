run(){ BF=$1 BT="$2" BU=$3 BS="$4" timeout 420 node_modules/electron/dist/electron.exe . 2>&1 | grep -vE "ERROR:|WARNING:|^$" | head -60; }
run old.html "25c first start" a ""
run old.html "25c second start" a ""
run old.html "25c big cache, first" b "gpu-disk-cache-size-kb=524288 gpu-program-cache-size-kb=524288"
run old.html "25c big cache, second" b "gpu-disk-cache-size-kb=524288 gpu-program-cache-size-kb=524288"
