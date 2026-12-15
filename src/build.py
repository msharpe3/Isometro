# Builds ../index.html from shell.html and js/*.js (files are joined in name order)
import glob,os
here=os.path.dirname(os.path.abspath(__file__))
shell=open(os.path.join(here,'shell.html')).read()
js='\n'.join(open(f).read() for f in sorted(glob.glob(os.path.join(here,'js','*.js'))))
out=shell.replace('<!--APP-->','<script>{\n'+js+'\n}</script>')
open(os.path.join(here,'..','index.html'),'w').write(out)
print(len(out),'bytes')
