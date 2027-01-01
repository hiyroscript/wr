// The whole page as one text: its styles, its markup and then its scripts, in the order in
// which index.html loads them. The tests cut what they need out of this.
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const root=join(__dirname,'..'),read=file=>readFileSync(join(root,file),'utf8')
const page=read('index.html'),load=/<script defer src="([^"]+)"><\/script>\n/g
const styles=Array.from(page.matchAll(/<link rel="stylesheet" href="([^"]+)">/g),m=>m[1]),scripts=Array.from(page.matchAll(load),m=>m[1])
const html=[...styles.map(read),page.replace(load,''),'<script>',...scripts.map(read),'</script>'].join('\n')

module.exports={root,page,styles,scripts,html}
