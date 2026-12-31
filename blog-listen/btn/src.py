import json,glob,re
D='/tmp/claude-tool-results/452b91c9-80e2-5446-be15-78b1b01dbe1f/'
g=lambda t:json.load(open(glob.glob(D+t+'*')[0]))['data']
P={}
for t in ('toolu_013NYwttJx1ZuLLNP6kGbckS','toolu_01KB1gpMK5Z6Tq3N23qVKPXW','toolu_01191AFobbVbD37X5vy59zPX','toolu_011Dx56NXgUiPUy8ggrYf6x1','toolu_019eYf6N6ddJAhQi96VxHEtv','toolu_01Np6xXcs3HEL824JMz4KhEp','toolu_01UL2CL38RRvKZMF1skvdXyR','toolu_01H9AiiTPvAJyL7T3rrpfmoi'):
    d=g(t);P[f"{d['id']}:{d['slug']}"]=d['content']
for t in g('toolu_01KiFem8wXJR8s3kPC8X7oXL')+g('toolu_01XAhYHxCL1vHxF934i6LhZt'):
    if t['source']=='custom': P[t['id']]=t['content']['raw']
css=g('toolu_01R5JEznMaNG4nwGhEc9hJ6U')['styles']['css']
