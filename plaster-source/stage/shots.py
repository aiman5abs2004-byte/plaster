# shots.py name X0 X1 Ytop ... : makes the SHOTS line from metres (as in the photograph)
import sys
a=sys.argv[1:]; print(';'.join('%s %.5f %.5f %.5f'%(a[i],(float(a[i+1])*36+2050)/4096,(1894-float(a[i+3])*36)/4096,(float(a[i+2])-float(a[i+1]))*36/4096) for i in range(0,len(a),4)))
