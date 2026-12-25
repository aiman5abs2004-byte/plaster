# views.sh <width> <height> <rays> <name>... : renders views of the tour (shots.json), each with what its wet street mirrors.
cd "$(dirname "$0")"; W=$1; H=$2; R=$3; shift 3
ARGS=$(python - "$W" "$H" "$R" "$@" <<'P'
import json,sys
S=json.load(open('shots.json')); W,H,R=map(int,sys.argv[1:4])
for n in sys.argv[4:]:
    s=S[n]; x,y,z=s['eye']; u0,u1=s['u']; v0,v1=s['v']; w=W//2; k=round(w*.40/(u1-u0)); k+=k&1
    print(f"{n}:{x}:{y}:{-z}:{s['right']}:{s['tilt']}:{u0}:{u1}:{v1} under-{n}:{x}:{y}:{-z}:{s['right']}:{s['tilt']}:{u0}:{u1}:0.40:{w}:{k}:{max(16,R//2)}", end=' ')
P
)
./square.exe $W $H $R $ARGS | grep picture
