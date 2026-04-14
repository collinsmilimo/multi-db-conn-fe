"use client"
import { useState, useEffect, useCallback } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import useActiveAssetsStore from "@/zustand/activeAssets"
import { useLazyGetSchemaQuery, useRunQueryMutation, type Columns, type RunQueryResponse } from "@/redux/store/api/connections" // adjust to your actual import path

// ─── Types ───────────────────────────────────────────────────────────────────

interface Column {
  name: string
  type: string
  nullable: boolean
  default?: unknown
  key: string
  extra: string
}

// (Imported from connections API)

// (Imported from connections API)

type RecordRow = Record<string, unknown>

type SchemaChange =
  | { kind: "rename"; old: string; new: string }
  | { kind: "type"; column: string; old: string; new: string }
  | { kind: "nullable"; column: string; value: boolean }
  | { kind: "drop"; column: string }
  | { kind: "add"; column: Column }

// ─── SQL type helpers ─────────────────────────────────────────────────────────

const MYSQL_TYPES = [
  "INT", "BIGINT", "SMALLINT", "TINYINT", "FLOAT", "DOUBLE", "DECIMAL",
  "VARCHAR(255)", "TEXT", "LONGTEXT", "CHAR(1)", "DATE", "DATETIME",
  "TIMESTAMP", "BOOLEAN", "JSON", "BLOB",
]

// ─── Utility: build ALTER TABLE sql ──────────────────────────────────────────

function buildAlterSQL(table: string, changes: SchemaChange[]): string {
  if (!changes.length) return ""
  const clauses: string[] = []
  for (const c of changes) {
    if (c.kind === "rename") {
      clauses.push(`  RENAME COLUMN \`${c.old}\` TO \`${c.new}\``)
    } else if (c.kind === "type") {
      clauses.push(`  MODIFY COLUMN \`${c.column}\` ${c.new}`)
    } else if (c.kind === "nullable") {
      clauses.push(`  MODIFY COLUMN \`${c.column}\` ${c.value ? "NULL" : "NOT NULL"}`)
    } else if (c.kind === "drop") {
      clauses.push(`  DROP COLUMN \`${c.column}\``)
    } else if (c.kind === "add") {
      clauses.push(
        `  ADD COLUMN \`${c.column.name}\` ${c.column.type} ${c.column.nullable ? "NULL" : "NOT NULL"}`
      )
    }
  }
  return `ALTER TABLE \`${table}\`\n${clauses.join(",\n")};`
}

// ─── SQL value escaping ───────────────────────────────────────────────────────

function sqlVal(v: unknown): string {
  if (v === null || v === undefined || v === "") return "NULL"
  if (typeof v === "number") return String(v)
  return `'${String(v).replace(/'/g, "''")}'`
}

// ─── Tab 1: Data ─────────────────────────────────────────────────────────────

function DataTab({
  connectionId,
  database,
  table,
}: {
  connectionId: number
  database: string
  table: string
}) {
  const [runQuery] = useRunQueryMutation()

  const [rows, setRows] = useState<RecordRow[]>([])
  const [originalRows, setOriginalRows] = useState<RecordRow[]>([])
  const [columns, setColumns] = useState<string[]>([])
  const [pkCol, setPkCol] = useState<string>("")
  const [deletedIndices, setDeletedIndices] = useState<Set<number>>(new Set())
  const [dirtyIndices, setDirtyIndices] = useState<Set<number>>(new Set())
  const [showNewModal, setShowNewModal] = useState(false)
  const [newRecord, setNewRecord] = useState<RecordRow>({})
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null)

  const loadRecords = useCallback(async () => {
    setIsLoading(true)
    setFeedback(null)
    try {
      const res = await runQuery({
        id: connectionId,
        body: { query: `SELECT * FROM \`${database}\`.\`${table}\` LIMIT 20;`, log: false },
      }).unwrap()
      const rawRows = (res?.rows ?? []) as unknown[][]
      const cols = res?.columns ?? []
      // Backend returns rows as arrays — zip each with column names into objects
      const fetched: RecordRow[] = rawRows.map(row =>
        Object.fromEntries(cols.map((col, i) => [col, row[i]]))
      )
      setColumns(cols)
      setPkCol(cols.find(c => c.toLowerCase() === "id") ?? cols[0] ?? "")
      setRows(fetched.map(r => ({ ...r })))
      setOriginalRows(fetched.map(r => ({ ...r })))
      setDeletedIndices(new Set())
      setDirtyIndices(new Set())
    } catch (e: unknown) {
      const errorData = e as { data?: { detail?: string } };
      setFeedback({ ok: false, msg: errorData?.data?.detail ?? "Failed to load records" })
    } finally {
      setIsLoading(false)
    }
  }, [connectionId, database, table, runQuery])

  useEffect(() => { loadRecords() }, [loadRecords])

  const handleCellChange = (rowIdx: number, col: string, val: string) => {
    setRows(prev => {
      const next = [...prev]
      next[rowIdx] = { ...next[rowIdx], [col]: val }
      return next
    })
    setDirtyIndices(prev => new Set([...prev, rowIdx]))
  }

  const handleDelete = (idx: number) => {
    setDeletedIndices(prev => new Set([...prev, idx]))
    setDirtyIndices(prev => { const s = new Set(prev); s.delete(idx); return s })
  }

  const handleUndoDelete = (idx: number) =>
    setDeletedIndices(prev => { const s = new Set(prev); s.delete(idx); return s })

  const handleSaveChanges = async () => {
    setIsSaving(true)
    setFeedback(null)
    const queries: string[] = []

    for (const idx of deletedIndices) {
      const row = originalRows[idx]
      queries.push(`DELETE FROM \`${database}\`.\`${table}\` WHERE \`${pkCol}\` = ${sqlVal(row[pkCol])};`)
    }

    for (const idx of dirtyIndices) {
      if (deletedIndices.has(idx)) continue
      const row = rows[idx]
      const orig = originalRows[idx]
      const setClauses = columns
        .filter(c => c !== pkCol && row[c] !== orig[c])
        .map(c => `\`${c}\` = ${sqlVal(row[c])}`)
        .join(", ")
      if (!setClauses) continue
      queries.push(
        `UPDATE \`${database}\`.\`${table}\` SET ${setClauses} WHERE \`${pkCol}\` = ${sqlVal(orig[pkCol])};`
      )
    }

    if (!queries.length) { setIsSaving(false); return }

    try {
      for (const q of queries) {
        await runQuery({ id: connectionId, body: { query: q, log: true } }).unwrap()
      }
      setFeedback({ ok: true, msg: `✓ ${queries.length} change(s) saved` })
      await loadRecords()
    } catch (e: unknown) {
      const errorData = e as { data?: { detail?: string } };
      setFeedback({ ok: false, msg: `✗ ${errorData?.data?.detail ?? "Save failed"}` })
    } finally {
      setIsSaving(false)
    }
  }

  const handleCreateRecord = async () => {
    const filledCols = Object.keys(newRecord).filter(k => newRecord[k] !== "")
    if (!filledCols.length) return
    const cols = filledCols.map(c => `\`${c}\``).join(", ")
    const vals = filledCols.map(c => sqlVal(newRecord[c])).join(", ")
    const q = `INSERT INTO \`${database}\`.\`${table}\` (${cols}) VALUES (${vals});`
    try {
      await runQuery({ id: connectionId, body: { query: q, log: true } }).unwrap()
      setShowNewModal(false)
      setNewRecord({})
      setFeedback({ ok: true, msg: "✓ Record created" })
      await loadRecords()
    } catch (e: unknown) {
      const errorData = e as { data?: { detail?: string } };
      setFeedback({ ok: false, msg: `✗ ${errorData?.data?.detail ?? "Insert failed"}` })
    }
  }

  const hasPendingChanges = deletedIndices.size > 0 || dirtyIndices.size > 0

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">
          Showing up to 20 records from <code className="text-xs bg-muted px-1 rounded">{database}.{table}</code>
        </span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={loadRecords} disabled={isLoading}>
            {isLoading ? "Loading…" : "Refresh"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowNewModal(true)} disabled={!columns.length}>
            + New Record
          </Button>
          {hasPendingChanges && (
            <Button size="sm" onClick={handleSaveChanges} disabled={isSaving}>
              {isSaving ? "Saving…" : `Save Changes (${deletedIndices.size + dirtyIndices.size})`}
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div className={`text-xs px-3 py-2 rounded border ${feedback.ok ? "bg-green-50 border-green-200 text-green-700 dark:bg-green-950 dark:border-green-800 dark:text-green-400" : "bg-red-50 border-red-200 text-red-700 dark:bg-red-950 dark:border-red-800 dark:text-red-400"}`}>
          {feedback.msg}
        </div>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

      {columns.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-muted/50">
                {columns.map(col => (
                  <th key={col} className="text-left px-3 py-2 font-medium text-muted-foreground border-b whitespace-nowrap">
                    {col}
                  </th>
                ))}
                <th className="px-3 py-2 border-b w-10" />
              </tr>
            </thead>
            <tbody>
              {
                rows.map((row, idx) => {
                  const isDeleted = deletedIndices.has(idx)
                  const isDirty = dirtyIndices.has(idx)
                  return (
                    <tr
                      key={idx}
                      className={`border-b last:border-0 transition-colors ${isDeleted ? "opacity-40 bg-red-50 dark:bg-red-950/30" : isDirty ? "bg-amber-50 dark:bg-amber-950/20" : "hover:bg-muted/30"}`}
                    >
                      {columns.map(col => (
                        <td key={col} className="px-1 py-1">
                          {isDeleted ? (
                            <span className="px-2 text-muted-foreground line-through">{String(row[col] ?? "")}</span>
                          ) : (
                            <input
                              className="w-full min-w-[80px] px-2 py-1 rounded bg-transparent border border-transparent hover:border-border focus:border-ring focus:outline-none focus:bg-background transition text-sm"
                              value={(row[col] as string | number | undefined) ?? ""}
                              onChange={e => handleCellChange(idx, col, e.target.value)}
                            />
                          )}
                        </td>
                      ))}
                      <td className="px-2 py-1">
                        {isDeleted ? (
                          <button
                            className="text-xs text-blue-500 hover:underline"
                            onClick={() => handleUndoDelete(idx)}
                          >
                            Undo
                          </button>
                        ) : (
                          <button
                            className="text-xs text-red-400 hover:text-red-600"
                            onClick={() => handleDelete(idx)}
                            title="Delete row"
                          >
                            ✕
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
              }
            </tbody>
          </table>
        </div>
      )}

      {/* New Record Modal */}
      <Dialog open={showNewModal} onOpenChange={setShowNewModal}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Record — {table}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {columns.map(col => (
              <div key={col} className="space-y-1">
                <Label htmlFor={`new-${col}`} className="text-sm">{col}</Label>
                <Input
                  id={`new-${col}`}
                  value={(newRecord[col] as string | number | undefined) ?? ""}
                  onChange={e => setNewRecord(prev => ({ ...prev, [col]: e.target.value }))}
                  placeholder={`Enter ${col}`}
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewModal(false)}>Cancel</Button>
            <Button onClick={handleCreateRecord} disabled={isSaving}>
              {isSaving ? "Creating…" : "Create Record"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── Tab 2: Schema ────────────────────────────────────────────────────────────

function SchemaTab({
  connectionId,
  database,
  table,
}: {
  connectionId: number
  database: string
  table: string
}) {
  const [fetchSchema, { data, isLoading, error }] = useLazyGetSchemaQuery()
  const [runQuery, { isLoading: isRunning }] = useRunQueryMutation()

  const [localCols, setLocalCols] = useState<Column[]>([])
  const [changes, setChanges] = useState<SchemaChange[]>([])
  const [generatedSQL, setGeneratedSQL] = useState("")
  const [showAddModal, setShowAddModal] = useState(false)
  const [prevData, setPrevData] = useState<typeof data>()
  const [newCol, setNewCol] = useState<Partial<Column>>({ nullable: true })
  const [execResult, setExecResult] = useState<string | null>(null)

  if (data !== prevData) {
    setPrevData(data)
    if (data?.columns) {
      setLocalCols(data.columns.map((c: Columns) => ({ ...c } as Column)))
      setChanges([])
      setGeneratedSQL("")
    }
  }

  const loadSchema = useCallback(() => {
    fetchSchema({ id: connectionId, database, table })
  }, [connectionId, database, table, fetchSchema])

  useEffect(() => {
    loadSchema()
  }, [loadSchema])

  const recordChange = (change: SchemaChange) => {
    setChanges(prev => [...prev, change])
  }

  const handleNameChange = (idx: number, newName: string) => {
    const old = localCols[idx].name
    setLocalCols(prev => {
      const next = [...prev]
      next[idx] = { ...next[idx], name: newName }
      return next
    })
    recordChange({ kind: "rename", old, new: newName })
  }

  const handleTypeChange = (idx: number, newType: string) => {
    const col = localCols[idx].name
    setLocalCols(prev => {
      const next = [...prev]
      next[idx] = { ...next[idx], type: newType }
      return next
    })
    const oldType = localCols[idx].type
    recordChange({ kind: "type", column: col, old: oldType, new: newType })
  }

  const handleNullableChange = (idx: number, val: boolean) => {
    const col = localCols[idx].name
    setLocalCols(prev => {
      const next = [...prev]
      next[idx] = { ...next[idx], nullable: val }
      return next
    })
    recordChange({ kind: "nullable", column: col, value: val })
  }

  const handleDropColumn = (idx: number) => {
    const col = localCols[idx].name
    recordChange({ kind: "drop", column: col })
    setLocalCols(prev => prev.filter((_, i) => i !== idx))
  }

  const handleAddColumn = () => {
    if (!newCol.name) return
    const col: Column = {
      name: newCol.name!,
      type: 'VARCHAR(255)',
      nullable: newCol.nullable ?? true,
      key: "",
      extra: newCol.extra ?? "VARCHAR(255)",
      default: null,
    }
    setLocalCols(prev => [...prev, col])
    recordChange({ kind: "add", column: col })
    setNewCol({ nullable: true })
    setShowAddModal(false)
  }

  const handleGenerateSQL = () => {
    const sql = buildAlterSQL(table, changes)
    setGeneratedSQL(sql || "-- No changes detected")
  }

  const handleExecuteSQL = async () => {
    if (!generatedSQL || generatedSQL.startsWith("--")) return
    try {
      await runQuery({ id: connectionId, body: { query: generatedSQL, log: true } }).unwrap()
      setExecResult("✓ Schema updated successfully")
      loadSchema()
      setChanges([])
    } catch (e: unknown) {
      const errorData = e as { data?: { detail?: string } };
      setExecResult(`✗ Error: ${errorData?.data?.detail ?? "Unknown error"}`)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">
          Schema for <code className="text-xs bg-muted px-1 rounded">{database}.{table}</code>
        </span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowAddModal(true)}>
            + Add Column
          </Button>
          <Button size="sm" variant="outline" onClick={handleGenerateSQL} disabled={!changes.length}>
            Generate SQL
          </Button>
        </div>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading schema…</p>}
      {error && <p className="text-sm text-red-500">Failed to load schema.</p>}

      {localCols.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-muted/50">
                <th className="text-left px-3 py-2 font-medium text-muted-foreground border-b">Column Name</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground border-b">Type</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground border-b">Nullable</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground border-b">Key</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground border-b">Extra</th>
                <th className="px-3 py-2 border-b w-10" />
              </tr>
            </thead>
            <tbody>
              {localCols.map((col, idx) => (
                <tr key={`${idx}`} className="border-b last:border-0 hover:bg-muted/20">
                  <td className="px-1 py-1">
                    <input
                      className="w-full min-w-[100px] px-2 py-1 rounded bg-transparent border border-transparent hover:border-border focus:border-ring focus:outline-none focus:bg-background transition text-sm"
                      value={col.name}
                      onChange={e => handleNameChange(idx, e.target.value)}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <Select value={col.type} onValueChange={v => handleTypeChange(idx, v)}>
                      <SelectTrigger className="px-2 py-1 h-8 bg-transparent border-transparent hover:border-border focus:ring-0 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MYSQL_TYPES.map(t => t.toLowerCase()).includes(col.type.toLowerCase()) && (
                          <SelectItem value={col.type}>{col.type}</SelectItem>
                        )}
                        {MYSQL_TYPES.map(t => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-3 py-1">
                    <Switch
                      checked={col.nullable}
                      onCheckedChange={v => handleNullableChange(idx, v)}
                      aria-label="Nullable"
                    />
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {col.key ? <Badge variant="outline" className="text-xs">{col.key}</Badge> : "—"}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground text-xs">{col.extra || "—"}</td>
                  <td className="px-2 py-1">
                    {col.key !== "PRI" && (
                      <button
                        className="text-xs text-red-400 hover:text-red-600"
                        onClick={() => handleDropColumn(idx)}
                        title="Drop column"
                      >
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {changes.length > 0 && (
        <div className="text-xs text-muted-foreground border rounded px-3 py-2 space-y-1">
          <p className="font-medium text-foreground">Pending changes ({changes.length})</p>
          {changes.map((c, i) => (
            <p key={i}>
              {c.kind === "rename" && `Rename column "${c.old}" → "${c.new}"`}
              {c.kind === "type" && `Change type of "${c.column}": ${c.old} → ${c.new}`}
              {c.kind === "nullable" && `Set "${c.column}" nullable: ${c.value}`}
              {c.kind === "drop" && `Drop column "${c.column}"`}
              {c.kind === "add" && `Add column "${c.column.name}"`}
            </p>
          ))}
        </div>
      )}

      {generatedSQL && (
        <div className="space-y-2">
          <Textarea
            className="font-mono text-xs min-h-[120px]"
            value={generatedSQL}
            onChange={e => setGeneratedSQL(e.target.value)}
          />
          {execResult && (
            <p className={`text-xs ${execResult.startsWith("✓") ? "text-green-600" : "text-red-500"}`}>
              {execResult}
            </p>
          )}
          <Button size="sm" onClick={handleExecuteSQL} disabled={isRunning || generatedSQL.startsWith("--")}>
            {isRunning ? "Executing…" : "Execute SQL"}
          </Button>
        </div>
      )}

      {/* Add Column Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Column</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Column Name</Label>
              <Input
                placeholder="column_name"
                value={newCol.name ?? ""}
                onChange={e => setNewCol(p => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Type</Label>
              <select
                className="w-full px-3 py-2 rounded-md border border-input bg-background text-sm"
                value={newCol.extra ?? "VARCHAR(255)"}
                onChange={e => setNewCol(p => ({ ...p, extra: e.target.value }))}
              >
                {MYSQL_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={newCol.nullable ?? true}
                onCheckedChange={v => setNewCol(p => ({ ...p, nullable: v }))}
              />
              <Label>Nullable</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddModal(false)}>Cancel</Button>
            <Button onClick={handleAddColumn} disabled={!newCol.name}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── Tab 3: Query ─────────────────────────────────────────────────────────────

function QueryTab({ connectionId }: { connectionId: number }) {
  const [runQuery, { isLoading }] = useRunQueryMutation()
  const [query, setQuery] = useState("")
  const [logQuery, setLogQuery] = useState(true)
  const [result, setResult] = useState<RunQueryResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleRun = async () => {
    if (!query.trim()) return
    setError(null)
    setResult(null)
    try {
      const res = await runQuery({ id: connectionId, body: { query: query.trim(), log: logQuery } }).unwrap()
      setResult(res as RunQueryResponse)
    } catch (e: unknown) {
      const errorData = e as { data?: { detail?: string } };
      setError(errorData?.data?.detail ?? JSON.stringify((e as { data?: unknown })?.data) ?? "Unknown error")
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault()
      handleRun()
    }
  }

  const resultCols: string[] = result?.columns ?? []
  const resultRows: RecordRow[] = (result?.rows ?? []).map(row =>
    Object.fromEntries(resultCols.map((col, i) => [col, row[i]]))
  )

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Textarea
          className="font-mono text-sm min-h-[140px]"
          placeholder={`SELECT * FROM \`${connectionId}\` LIMIT 10;\n\n-- Press Ctrl+Enter / ⌘+Enter to run`}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
        />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Switch checked={logQuery} onCheckedChange={setLogQuery} id="log-toggle" />
            <Label htmlFor="log-toggle" className="text-sm text-muted-foreground">Log query</Label>
          </div>
          <Button size="sm" onClick={handleRun} disabled={isLoading || !query.trim()}>
            {isLoading ? "Running…" : "Run Query"}
          </Button>
        </div>
      </div>

      {error && (
        <div className="text-xs bg-red-50 border border-red-200 text-red-700 dark:bg-red-950 dark:border-red-800 dark:text-red-400 px-3 py-2 rounded font-mono whitespace-pre-wrap">
          {error}
        </div>
      )}

      {result && !resultRows.length && (
        <div className="text-xs bg-green-50 border border-green-200 text-green-700 dark:bg-green-950 dark:border-green-800 dark:text-green-400 px-3 py-2 rounded">
          ✓ Query executed successfully.
          {result.affected_rows != null && ` ${result.affected_rows} row(s) affected.`}
        </div>
      )}

      {resultRows.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-muted/50">
                {resultCols.map(col => (
                  <th key={col} className="text-left px-3 py-2 font-medium text-muted-foreground border-b whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resultRows.map((row, i) => (
                <tr key={i} className="border-b last:border-0 hover:bg-muted/20">
                  {resultCols.map(col => (
                    <td key={col} className="px-3 py-2 text-sm">
                      {row[col] === null
                        ? <span className="text-muted-foreground italic">NULL</span>
                        : String(row[col])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground px-3 py-1.5 border-t">
            {resultRows.length} row{resultRows.length !== 1 ? "s" : ""}
          </p>
        </div>
      )}
    </div>
  )
}

// ─── Root component ───────────────────────────────────────────────────────────

export default function Home() {
  const { assets: { table, database, connection } } = useActiveAssetsStore()
  const [activeTab, setActiveTab] = useState("data")

  if (!connection || !database || !table) {
    return (
      <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
        Select a connection, database, and table to get started.
      </div>
    )
  }

  return (
    <div className="w-full">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full">
          <TabsTrigger value="data" className="flex-1">Data</TabsTrigger>
          <TabsTrigger value="schema" className="flex-1">Schema</TabsTrigger>
          <TabsTrigger value="query" className="flex-1">Query</TabsTrigger>
        </TabsList>

        <TabsContent value="data" className="mt-4">
          {activeTab === "data" && (
            <DataTab connectionId={connection} database={database} table={table} />
          )}
        </TabsContent>

        <TabsContent value="schema" className="mt-4">
          {activeTab === "schema" && (
            <SchemaTab connectionId={connection} database={database} table={table} />
          )}
        </TabsContent>

        <TabsContent value="query" className="mt-4">
          {activeTab === "query" && (
            <QueryTab connectionId={connection} />
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}