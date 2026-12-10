import { useState } from 'react';
import api from '../backends';
import { Load, Table, useLoad } from '../components/Data';

export function Menu() {
  const res = useLoad(api.getMenu);
  const [text, setText] = useState('');
  return (<><h2>Menu</h2><input placeholder="Filter by name or category" value={text} onChange={(e) => setText(e.target.value)} />
    <Load res={res}>{(d) => <Table rows={d.filter((r) => `${r.item_name} ${r.category}`.toLowerCase().includes(text.toLowerCase()))} />}</Load></>);
}
export const Tables = () => <><h2>Tables</h2><Load res={useLoad(api.getTables)}>{(d) => <Table rows={d} />}</Load></>;
export const Customers = () => <><h2>Customers</h2><Load res={useLoad(api.getCustomers)}>{(d) => <Table rows={d} />}</Load></>;
export const Staff = () => <><h2>Staff</h2><Load res={useLoad(api.getStaff)}>{(d) => <Table rows={d} />}</Load></>;
export function Reports() {
  const res = useLoad(api.getReports);
  return (<><h2>Reports</h2><Load res={res}>{(d) => Object.entries(d).map(([k, rows]) => (
    <section key={k}><h3>{k.replaceAll('_', ' ')}</h3><Table rows={rows} /></section>))}</Load></>);
}
