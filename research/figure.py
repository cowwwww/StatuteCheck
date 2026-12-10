"""Render the directional transfer census. Requires Matplotlib."""
import json
from pathlib import Path

import matplotlib as mpl
mpl.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap

out = Path(__file__).resolve().parent / 'results'
data = json.loads((out/'transfer.json').read_text())
states = data['states']
by_pair = {(p['from'],p['to']): p for p in data['pairs']}
matrix = [[by_pair[(s,t)]['collisionAmongHits'] if s != t else float('nan')
           for t in states] for s in states]
mpl.rcParams.update({'svg.hashsalt':'statutecheck-transfer-v1','svg.fonttype':'none',
                     'font.family':'DejaVu Sans','font.size':11})
colors = LinearSegmentedColormap.from_list('rates',['#edf3ec','#a9c7ae','#225e50'])
colors.set_bad('#f7f6f1')
fig, ax = plt.subplots(figsize=(6.5,4.35), layout='constrained')
ax.imshow(matrix, cmap=colors, vmin=0, vmax=100, aspect='auto')
ax.set_xticks(range(len(states)),labels=states)
ax.xaxis.tick_top()
ax.set_yticks(range(len(states)), labels=states)
ax.set(xlabel='Destination state',ylabel='Source state')
ax.xaxis.set_label_position('top')
ax.xaxis.labelpad=9
ax.tick_params(length=0,pad=6)
for i,s in enumerate(states):
    for j,t in enumerate(states):
        v = by_pair.get((s,t))
        label = f"{v['collisions']} / {v['hits']}" if v else '—'
        ax.text(j,i,label,ha='center',va='center',color='white' if v and v['collisionAmongHits']>65 else '#18392e',
                fontsize=11)
for n in range(len(states)+1):
    ax.axhline(n-.5,color='white',lw=2)
    ax.axvline(n-.5,color='white',lw=2)
for edge in ax.spines.values():
    edge.set_visible(False)
target = out/'transfer-matrix.svg'
fig.savefig(target,metadata={'Date':None},transparent=True)
target.write_text('\n'.join(line.rstrip() for line in target.read_text().splitlines())+'\n')
