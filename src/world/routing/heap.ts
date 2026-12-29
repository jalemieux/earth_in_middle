/** Binary min-heap used by the A* frontier. Store keys and node IDs in two
 * dense arrays to avoid collecting millions of temporary objects. */
export class Frontier {
  private nodes:number[]=[]
  private keys:number[]=[]
  get length(){return this.nodes.length}
  push(node:number,cost:number) {
    let i=this.nodes.length
    while(i){
      const p=(i-1)>>1
      if(cost>=this.keys[p])break
      this.nodes[i]=this.nodes[p]
      this.keys[i]=this.keys[p]
      i=p
    }
    this.nodes[i]=node
    this.keys[i]=cost
  }
  pop() {
    const id=this.nodes[0],node=this.nodes.pop()!,cost=this.keys.pop()!,n=this.nodes.length
    if(!n)return id
    let i=0
    for(;;){
      let j=(i<<1)+1
      if(j>=n)break
      if(j+1<n&&this.keys[j+1]<this.keys[j])j++
      if(cost<=this.keys[j])break
      this.nodes[i]=this.nodes[j]
      this.keys[i]=this.keys[j]
      i=j
    }
    this.nodes[i]=node
    this.keys[i]=cost
    return id
  }
}
