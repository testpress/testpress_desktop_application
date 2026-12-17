import { execFileSync, execSync } from 'child_process';

const _default = async function (context) {
    const { electronPlatformName, appOutDir } = context;
    if (electronPlatformName === 'darwin') {
        console.log('Signing with EVS for macOS...');
        try {
            execSync(`python3 -m castlabs_evs.vmp sign-pkg "${appOutDir}"`, {
                stdio: 'inherit'
            });
            console.log('EVS signing completed successfully');
        } catch (error) {
            console.error('EVS signing failed:', error);
            throw error;
        }
    }
    if (electronPlatformName === 'win32' && process.env.TESTPRESS_GLOBALSIGN_EV_SIGNING === 'true') {
        console.log('Signing Windows package with CastLabs EVS...');
        const user = process.env.EVS_USER;
        const password = process.env.EVS_PASSWORD;
        if (!user || !password) {
            throw new Error('EVS_USER and EVS_PASSWORD are required for Windows VMP signing.');
        }
        try {
            execFileSync('python', [
                '-m', 'castlabs_evs.vmp', 'sign-pkg',
                '-A', user,
                '-P', password,
                appOutDir
            ], { stdio: 'inherit' });
            console.log('EVS signing completed successfully');
        } catch {
            throw new Error('CastLabs EVS Windows VMP signing failed. Command arguments were omitted to protect credentials.');
        }
    }
};
export { _default as default };
