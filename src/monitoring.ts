import si from 'systeminformation';

export async function getSystemStats() {
    try {
        const cpu = await si.currentLoad();
        const mem = await si.mem();
        const fs = await si.fsSize();
        const gpu = await si.graphics();

        return {
            cpu: Math.round(cpu.currentLoad),
            mem: {
                total: mem.total,
                used: mem.active,
                free: mem.available
            },
            disk: fs.map(d => ({
                fs: d.fs,
                size: d.size,
                used: d.used,
                use: d.use
            })),
            gpu: gpu.controllers.map(g => ({
                model: g.model,
                utilization: g.utilizationGpu || 0,
                memoryTotal: g.memoryTotal,
                memoryUsed: g.memoryUsed
            }))
        };
    } catch (error) {
        console.error('Error fetching system stats:', error);
        return null;
    }
}
