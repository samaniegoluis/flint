// The core's form messages with an id (milestone 95, D-192), as src/domain/messages.cf
// has them: the demo's `fail` gives a matching message its id and params, so `--json`
// shows them as the real CLI does. demo.test.ts holds this table to the core's.
import type { ErrorCode } from './errors.ts';

export interface CoreMessageDef { id: string; code: ErrorCode; text: string }

export const CORE_FORM_MESSAGES: CoreMessageDef[] = [
	{ id: "name.alias.length", code: "invalid", text: "alias must be 1-64 characters" },
	{ id: "name.alias.first", code: "invalid", text: "alias '{value}' must not start with '-' or '.'" },
	{ id: "name.alias.chars", code: "invalid", text: "alias '{value}' may use only letters, digits, '.', '_' and '-'" },
	{ id: "name.key.length", code: "invalid", text: "key name must be 1-64 characters" },
	{ id: "name.key.first", code: "invalid", text: "key name '{value}' must not start with '-' or '.'" },
	{ id: "name.key.chars", code: "invalid", text: "key name '{value}' may use only letters, digits, '.', '_' and '-'" },
	{ id: "name.credential.length", code: "invalid", text: "credential name must be 1-64 characters" },
	{ id: "name.credential.first", code: "invalid", text: "credential name '{value}' must not start with '-' or '.'" },
	{ id: "name.credential.chars", code: "invalid", text: "credential name '{value}' may use only letters, digits, '.', '_' and '-'" },
	{ id: "name.tag.length", code: "invalid", text: "tag must be 1-64 characters" },
	{ id: "name.tag.first", code: "invalid", text: "tag '{value}' must not start with '-' or '.'" },
	{ id: "name.tag.chars", code: "invalid", text: "tag '{value}' may use only letters, digits, '.', '_' and '-'" },
	{ id: "text.label.long", code: "invalid", text: "label must be at most {max} characters" },
	{ id: "text.label.single_line", code: "invalid", text: "label must be a single line" },
	{ id: "text.label.control", code: "invalid", text: "label must not contain control characters" },
	{ id: "text.user.long", code: "invalid", text: "user must be at most {max} characters" },
	{ id: "text.user.single_line", code: "invalid", text: "user must be a single line" },
	{ id: "text.user.control", code: "invalid", text: "user must not contain control characters" },
	{ id: "text.notes.long", code: "invalid", text: "notes must be at most {max} characters" },
	{ id: "text.notes.control", code: "invalid", text: "notes must not contain control characters" },
	{ id: "text.initial_command.long", code: "invalid", text: "initial command must be at most {max} characters" },
	{ id: "text.initial_command.single_line", code: "invalid", text: "initial command must be a single line" },
	{ id: "text.initial_command.control", code: "invalid", text: "initial command must not contain control characters" },
	{ id: "text.domain.long", code: "invalid", text: "domain must be at most {max} characters" },
	{ id: "text.domain.single_line", code: "invalid", text: "domain must be a single line" },
	{ id: "text.domain.control", code: "invalid", text: "domain must not contain control characters" },
	{ id: "text.terminal_font.long", code: "invalid", text: "terminal font must be at most {max} characters" },
	{ id: "text.terminal_font.single_line", code: "invalid", text: "terminal font must be a single line" },
	{ id: "text.terminal_font.control", code: "invalid", text: "terminal font must not contain control characters" },
	{ id: "text.vault_name.long", code: "invalid", text: "vault name must be at most {max} characters" },
	{ id: "text.vault_name.single_line", code: "invalid", text: "vault name must be a single line" },
	{ id: "text.vault_name.control", code: "invalid", text: "vault name must not contain control characters" },
	{ id: "group.name_length", code: "invalid", text: "group name must be 1-64 characters" },
	{ id: "group.name_slash", code: "invalid", text: "group name must not contain '/'" },
	{ id: "group.name_spaces", code: "invalid", text: "group name must not start or end with a space" },
	{ id: "group.path_empty", code: "invalid", text: "group path must not be empty" },
	{ id: "group.not_found", code: "not_found", text: "no group '{path}'" },
	{ id: "group.too_deep", code: "invalid", text: "groups nest at most 16 levels deep" },
	{ id: "group.exists", code: "conflict", text: "group '{path}' already exists" },
	{ id: "group.name_taken", code: "conflict", text: "a group named '{name}' already exists there" },
	{ id: "group.not_empty", code: "conflict", text: "group '{path}' is not empty ({hosts} hosts, {subgroups} subgroups)" },
	{ id: "host.port", code: "invalid", text: "port must be 1-65535" },
	{ id: "host.hostname_length", code: "invalid", text: "hostname must be 1-253 characters" },
	{ id: "host.hostname_chars", code: "invalid", text: "hostname must not contain spaces or control characters" },
	{ id: "host.color", code: "invalid", text: "color must be '#rrggbb'" },
	{ id: "host.own_jump", code: "invalid", text: "a host cannot be its own jump host" },
	{ id: "host.not_found", code: "not_found", text: "no host '{alias}'" },
	{ id: "host.exists", code: "conflict", text: "a host with alias '{alias}' already exists" },
	{ id: "host.type_fixed", code: "invalid", text: "'{alias}' is an {type} host; a host's type cannot change (remove it and add it again)" },
	{ id: "host.rdp_no_jump", code: "invalid", text: "an RDP host has no jump host" },
	{ id: "host.jump_loop", code: "invalid", text: "jump host '{jump}' would make a loop" },
	{ id: "host.rdp_credential_no_password", code: "invalid", text: "credential '{name}' has no password; an RDP host logs in with a password" },
	{ id: "host.rdp_no_key", code: "invalid", text: "an RDP host logs in with a password, not an SSH key" },
	{ id: "host.used_as_jump", code: "conflict", text: "host '{other}' uses '{alias}' as its jump host" },
	{ id: "key.not_found", code: "not_found", text: "no key '{name}'" },
	{ id: "key.exists", code: "conflict", text: "a key named '{name}' already exists" },
	{ id: "key.used_by_host", code: "conflict", text: "host '{alias}' uses key '{key}'" },
	{ id: "key.used_by_credential", code: "conflict", text: "credential '{name}' uses key '{key}'" },
	{ id: "key.not_encrypted", code: "invalid", text: "key '{name}' is not encrypted, so it takes no passphrase" },
	{ id: "key.wrong_passphrase", code: "invalid", text: "that passphrase does not open key '{name}'" },
	{ id: "credential.not_found", code: "not_found", text: "no credential '{name}'" },
	{ id: "credential.exists", code: "conflict", text: "a credential named '{name}' already exists" },
	{ id: "credential.needs_user", code: "invalid", text: "a credential needs a user" },
	{ id: "credential.used_by_host", code: "conflict", text: "host '{alias}' uses credential '{name}'" },
	{ id: "tunnel.name_missing", code: "invalid", text: "a tunnel needs a name" },
	{ id: "tunnel.name_length", code: "invalid", text: "a tunnel name has at most {max} characters" },
	{ id: "tunnel.name_chars", code: "invalid", text: "a tunnel name has only letters, digits, '-', '.' and '_'" },
	{ id: "tunnel.local_port_range", code: "invalid", text: "the local port {port} is not between 1 and 65535" },
	{ id: "tunnel.local_port_missing", code: "invalid", text: "the local port is missing" },
	{ id: "tunnel.local_port_nan", code: "invalid", text: "the local port '{text}' is not a number" },
	{ id: "tunnel.dest_port_range", code: "invalid", text: "the destination port {port} is not between 1 and 65535" },
	{ id: "tunnel.dest_port_missing", code: "invalid", text: "the destination port is missing" },
	{ id: "tunnel.dest_port_nan", code: "invalid", text: "the destination port '{text}' is not a number" },
	{ id: "tunnel.dest_missing", code: "invalid", text: "a tunnel needs a destination host" },
	{ id: "tunnel.dest_length", code: "invalid", text: "the destination host has at most {max} characters" },
	{ id: "tunnel.dest_chars", code: "invalid", text: "the destination host has a character a host name cannot have" },
	{ id: "tunnel.dest_format", code: "invalid", text: "a destination is host:port, or [address]:port" },
	{ id: "tunnel.dest_ipv6", code: "invalid", text: "an IPv6 destination goes in brackets: [address]:port" },
	{ id: "tunnel.exists", code: "conflict", text: "host already has a tunnel named '{name}'" },
	{ id: "tunnel.not_found", code: "not_found", text: "no tunnel '{name}' on host '{alias}'" },
	{ id: "workspace.name_missing", code: "invalid", text: "a workspace needs a name" },
	{ id: "workspace.name_length", code: "invalid", text: "a workspace name has at most {max} characters" },
	{ id: "workspace.name_control", code: "invalid", text: "a workspace name has no control characters" },
	{ id: "workspace.exists", code: "conflict", text: "a workspace named '{name}' already exists" },
	{ id: "workspace.rdp_place", code: "invalid", text: "'{alias}' is a remote desktop, which opens in a tab of its own" },
	{ id: "settings.ntfy_topic", code: "invalid", text: "the ntfy topic must be letters, digits, '-' or '_', at most {max}" },
	{ id: "settings.font_chars", code: "invalid", text: "terminal font must not contain quotes, backslashes, ';' or braces" },
];

function parse(text: string): { lits: string[]; names: string[] } {
	const lits: string[] = [];
	const names: string[] = [];
	let start = 0;
	for (;;) {
		const open = text.indexOf('{', start);
		const close = open < 0 ? -1 : text.indexOf('}', open);
		if (close < 0) break;
		lits.push(text.slice(start, open));
		names.push(text.slice(open + 1, close));
		start = close + 1;
	}
	lits.push(text.slice(start));
	return { lits, names };
}

/** The id and params of `message` under `code`, or null: a template's params match
 * anything between its literal pieces, as the core's matcher does. */
export function matchCoreMessage(code: ErrorCode, message: string): { id: string; params: string[] } | null {
	for (const d of CORE_FORM_MESSAGES) {
		if (d.code !== code) continue;
		const t = parse(d.text);
		const re = new RegExp('^' + t.lits.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.*)') + '$', 's');
		const m = re.exec(message);
		if (!m) continue;
		const params: string[] = [];
		const seen = new Set<string>();
		t.names.forEach((n, i) => { if (!seen.has(n)) { seen.add(n); params.push(m[i + 1]); } });
		return { id: d.id, params };
	}
	return null;
}
