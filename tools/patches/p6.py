p='src/audio.js'; s=open(p,encoding='utf-8').read()
def cut(a,b,new):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
# old single motor loop -> loops per head
cut("// ---- the motor hum (always running","// ---- the video's own sound", open('tools/patches/a_more.js',encoding='utf-8').read()+"\n")
open(p,'w',encoding='utf-8').write(s)
print('ok')
