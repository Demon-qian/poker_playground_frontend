import { Link } from 'react-router';

/** 历史与统计占位页（第二阶段占位，第五阶段实现；游标分页契约见 backend docs/api.md） */
export function HistoryPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-6 py-10">
      <h1 className="text-2xl font-bold">历史与统计</h1>
      <p className="text-emerald-300">战绩查询开发中，敬请期待</p>
      <Link to="/" className="text-sm text-emerald-400 underline hover:text-emerald-200">
        返回大厅
      </Link>
    </div>
  );
}
