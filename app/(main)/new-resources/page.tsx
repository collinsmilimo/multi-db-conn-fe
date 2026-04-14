'use client';

import { useState } from 'react';
import useActiveAssetsStore from '@/zustand/activeAssets';
import { useSearchParams, useRouter } from 'next/navigation';
import { useRunQueryMutation } from '@/redux/store/api/connections';
import { toast } from 'sonner';

interface Column {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
}

interface FormState {
  databaseName: string;
  tableName: string;
  columns: Column[];
}

const COLUMN_TYPES = [
  "INT", "BIGINT", "SMALLINT", "TINYINT", "FLOAT", "DOUBLE", "DECIMAL",
  "VARCHAR(255)", "TEXT", "LONGTEXT", "CHAR(1)", "DATE", "DATETIME",
  "TIMESTAMP", "BOOLEAN", "JSON", "BLOB", "INTEGER", "UUID", "JSONB",
  "SERIAL", "BIGSERIAL",
];

const defaultColumn = (): Column => ({ name: '', type: 'TEXT', nullable: true, primaryKey: false });

const esc = (name: string) => `\`${name.trim().replace(/`/g, '``')}\``;

const NewResources = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const action = searchParams.get('action') as 'database' | 'table' | null;

  const { assets: { database, connection } } = useActiveAssetsStore();
  const [runQuery, { isLoading }] = useRunQueryMutation();

  const [form, setForm] = useState<FormState>({
    databaseName: '',
    tableName: '',
    columns: [defaultColumn()],
  });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const updateColumn = (index: number, field: string, value: string | boolean) => {
    setForm(prev => {
      const cols = prev.columns.map((c) => ({ ...c })); // deep copy

      if (field === 'primaryKey' && value === true) {
        cols.forEach((c, i) => { if (i !== index) c.primaryKey = false; });
      }

      cols[index] = { ...cols[index], [field]: value };

      if (field === 'primaryKey' && value === true) {
        cols[index].nullable = false;
      }

      return { ...prev, columns: cols };
    });
  };

  const addColumn = () =>
    setForm(prev => ({ ...prev, columns: [...prev.columns, defaultColumn()] }));

  const removeColumn = (index: number) =>
    setForm(prev => ({ ...prev, columns: prev.columns.filter((_, i) => i !== index) }));

  const buildCreateTableSQL = (dbName: string | null, tableName: string, columns: Column[]) => {
    const validCols = columns.filter(c => c.name.trim());
    const pkCols = validCols.filter(c => c.primaryKey);

    const colDefs = validCols.map(c => {
      let def = `  ${esc(c.name)} ${c.type}`;
      if (!c.nullable) def += ' NOT NULL';
      if (c.primaryKey && pkCols.length === 1) def += ' PRIMARY KEY';
      return def;
    });

    if (pkCols.length > 1) {
      colDefs.push(`  PRIMARY KEY (${pkCols.map(c => esc(c.name)).join(', ')})`);
    }

    // Qualify table with db name when provided so it lands in the right database
    const tableRef = dbName ? `${esc(dbName)}.${esc(tableName)}` : esc(tableName);
    return `CREATE TABLE IF NOT EXISTS ${tableRef} (\n${colDefs.join(',\n')}\n);`;
  };

  const buildCreateDatabaseSQL = (dbName: string) =>
    `CREATE DATABASE ${esc(dbName)};`;

  const handleSubmit = async () => {
    setError(null);
    if (!connection) return setError('No active connection found.');

    try {
      if (action === 'table') {
        if (!form.tableName.trim()) return setError('Table name is required.');
        if (form.columns.every(c => !c.name.trim())) return setError('Add at least one column.');

        const query = buildCreateTableSQL(database ?? null, form.tableName, form.columns);
        await runQuery({ id: connection, body: { query, log: true } }).unwrap();

      } else {
        if (!form.databaseName.trim()) return setError('Database name is required.');
        if (!form.tableName.trim()) return setError('Table name is required.');
        if (form.columns.every(c => !c.name.trim())) return setError('Add at least one column.');

        // 1. Create the database
        await runQuery({
          id: connection,
          body: { query: buildCreateDatabaseSQL(form.databaseName), log: true },
        }).unwrap();

        // 2. Create the table inside the new database (db-qualified name, no USE needed)
        const tableQuery = buildCreateTableSQL(form.databaseName, form.tableName, form.columns);
        await runQuery({ id: connection, body: { query: tableQuery, log: true } }).unwrap();
      }

      setSuccess(true);
      toast.success("Resource created successfully")
      router.push('/');
    } catch (err: unknown) {
      const errorData = err as { data?: { detail?: string }, message?: string };
      setError(errorData?.data?.detail ?? errorData?.message ?? 'Something went wrong.');
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center p-8">
        <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {action === 'table' ? 'Table created successfully!' : 'Database and table created successfully!'}
        </p>
        <button onClick={() => router.back()} className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
          Go back
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-8 px-4 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
          {action === 'table' ? 'Create Table' : 'Create Database'}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {action === 'table'
            ? `Adding a table to ${database ?? 'the current database'}`
            : 'A new database will be created along with an initial table.'}
        </p>
      </div>

      {/* Database Name */}
      {action !== 'table' && (
        <div className="space-y-1">
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Database Name</label>
          <input
            type="text"
            value={form.databaseName}
            onChange={e => setForm(prev => ({ ...prev, databaseName: e.target.value }))}
            placeholder="e.g. my_database"
            className="w-full px-3 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      )}

      {action !== 'table' && (
        <div className="flex items-center gap-2">
          <div className="flex-1 h-px bg-gray-200 dark:bg-gray-700" />
          <span className="text-xs text-gray-400">Initial Table</span>
          <div className="flex-1 h-px bg-gray-200 dark:bg-gray-700" />
        </div>
      )}

      {/* Table Name */}
      <div className="space-y-1">
        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Table Name</label>
        <input
          type="text"
          value={form.tableName}
          onChange={e => setForm(prev => ({ ...prev, tableName: e.target.value }))}
          placeholder="e.g. users"
          className="w-full px-3 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Columns */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Columns</label>
          <button onClick={addColumn} className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
            + Add column
          </button>
        </div>

        {/* Column header */}
        <div className="grid grid-cols-[1fr_140px_56px_56px_20px] gap-2 px-1">
          <span className="text-xs text-gray-400">Name</span>
          <span className="text-xs text-gray-400">Type</span>
          <span className="text-xs text-gray-400 text-center">Nullable</span>
          <span className="text-xs text-gray-400 text-center">Primary Key</span>
          <span />
        </div>

        <div className="space-y-2">
          {form.columns.map((col, i) => (
            <div key={i} className="grid grid-cols-[1fr_140px_56px_56px_20px] gap-2 items-center">
              <input
                type="text"
                value={col.name}
                onChange={e => updateColumn(i, 'name', e.target.value)}
                placeholder="column_name"
                className="px-3 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <select
                value={col.type}
                onChange={e => updateColumn(i, 'type', e.target.value)}
                className="px-2 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {COLUMN_TYPES.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>

              {/* Nullable */}
              <div className="flex justify-center">
                <input
                  type="checkbox"
                  checked={col.nullable}
                  disabled={col.primaryKey}
                  onChange={e => updateColumn(i, 'nullable', e.target.checked)}
                  className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed"
                />
              </div>

              {/* Primary Key */}
              <div className="flex justify-center">
                <input
                  type="checkbox"
                  checked={col.primaryKey}
                  onChange={e => updateColumn(i, 'primaryKey', e.target.checked)}
                  title="Set as primary key"
                  className="rounded border-gray-300 text-amber-500 focus:ring-amber-400"
                />
              </div>

              {form.columns.length > 1 ? (
                <button
                  onClick={() => removeColumn(i)}
                  className="text-gray-400 hover:text-red-500 transition-colors"
                  aria-label="Remove column"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              ) : <span />}
            </div>
          ))}
        </div>

        {/* PK hint */}
        {form.columns.some(c => c.primaryKey) && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            {form.columns.filter(c => c.primaryKey).length > 1
              ? `Composite primary key: (${form.columns.filter(c => c.primaryKey).map(c => c.name || '…').join(', ')})`
              : `Primary key: ${form.columns.find(c => c.primaryKey)?.name || '…'}`}
          </p>
        )}
      </div>

      {/* Error */}
      {error && (
        <p className="text-xs text-red-500 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-md">{error}</p>
      )}

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          onClick={() => router.back()}
          className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={isLoading}
          className="px-4 py-2 text-sm font-medium rounded-md bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? 'Creating...' : action === 'table' ? 'Create Table' : 'Create Database'}
        </button>
      </div>
    </div>
  );
};

export default NewResources;