import sys,numpy as np,xatlas
d,n=sys.argv[1:3]
P=np.fromfile(f"{d}/{n}.pos",np.float32).reshape(-1,3);I=np.fromfile(f"{d}/{n}.idx",np.uint32).reshape(-1,3)
a=xatlas.Atlas();a.add_mesh(P,I)
c=xatlas.ChartOptions();c.max_cost=9.0;c.normal_deviation_weight=1.2;c.roundness_weight=.02;c.straightness_weight=4.0;c.max_iterations=2
p=xatlas.PackOptions();p.resolution=2048;p.padding=3;p.create_image=False;p.bruteForce=False
if n=='body': p.max_chart_size=0
a.generate(c,p)
vm,idx,uv=a[0]
vm.astype(np.uint32).tofile(f"{d}/{n}.vm");idx.astype(np.uint32).tofile(f"{d}/{n}.nidx");uv.astype(np.float32).tofile(f"{d}/{n}.uv")
print("  atlas",a.width,a.height,"charts",a.chart_count,"util",round(a.utilization,3),"verts",len(P),"->",len(vm),"atlases",a.atlas_count)
