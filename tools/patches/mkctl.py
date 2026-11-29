src=open('worldrise/control.html',encoding='utf-8').read()
head=src[:src.index('</style>')]
head=head.replace('<title>World Rise Settings</title>','<title>SpeedPrint Live Settings</title>')
head=head.replace('.vols { display:grid; grid-template-columns:1fr 1fr; gap:14px; }','.vols { display:grid; grid-template-columns:1fr 1fr 1fr; gap:14px; }')
body=open(r'speedprint/tools/control_body.html',encoding='utf-8').read()
open('speedprint/control.html','w',encoding='utf-8').write(head+"""  .inkrow { display:grid; grid-template-columns:repeat(4,1fr); gap:6px; margin-top:6px; }
  .inkrow div { height:8px; border-radius:4px; background:#2a2a3a; overflow:hidden; } .inkrow i { display:block; height:100%; }
</style>
</head>
<body>
"""+body+"""<script src="control.js"></script>
</body>
</html>
""")
