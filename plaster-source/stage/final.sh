# final.sh <name>... : the pictures of the tour as they are shipped, three at a time; the large files go as soon as they are packed.
cd "$(dirname "$0")"; export THREADS=${THREADS:-12} OPENBLAS_NUM_THREADS=2; F=../../themes/plaster/plaster
while [ $# -gt 0 ]; do B="$1 $2 $3"; bash views.sh 2400 1350 48 $B || exit 1; for n in $B; do python packcity.py $n $F 58 | tail -1 && python plancity.py out/plan-test.js $n | tail -1 && rm out/$n.raw out/under-$n.raw; echo "$n done $(date +%T)"; done; shift; shift 2>/dev/null; shift 2>/dev/null; done
exit 0
