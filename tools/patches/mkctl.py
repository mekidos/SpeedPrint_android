from pathlib import Path
root = Path(__file__).resolve().parents[2]
head = (root / "tools/control_head.html").read_text(encoding="utf-8")
body = (root / "tools/control_body.html").read_text(encoding="utf-8")
(root / "control.html").write_text(head + "\n</style>\n<link rel=\"stylesheet\" href=\"settings-layout.css\">\n</head>\n<body>\n" + body + "<script src=\"control.js\"></script>\n<script src=\"settings-layout.js\"></script>\n</body>\n</html>\n", encoding="utf-8")
