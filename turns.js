// Phân biệt lời cập nhật (tool-calls) với câu trả lời cuối đã hoàn thành.
export function turns(messages, getParts) {
  const result = [];
  let turn;
  for (const message of messages) {
    if (message.role === 'user') {
      turn = { id: message.id, parentID: message.id, messages: [], parts: [], finalTexts: [], complete: false, error: false, reasoning: 0, updates: 0 };
      turn.userTime = message.time?.created;
      result.push(turn); continue;
    }
    if (message.role !== 'assistant') continue;
    // OpenCode có thể chỉ tải phần đuôi lịch sử, thiếu user ở đầu trang.
    if (!turn && message.parentID) {
      turn = { id: message.parentID, parentID: message.parentID, messages: [], parts: [], finalTexts: [], complete: false, error: false, reasoning: 0, updates: 0, partial: true };
      result.push(turn);
    }
    if (!turn || message.parentID !== turn.id) continue;
    turn.messages.push(message);
    const parts = getParts(message.id) ?? [];
    turn.parts.push(...parts.filter(p => p.type === 'tool'));
    turn.reasoning += parts.filter(p => p.type === 'reasoning').length;
    turn.error ||= Boolean(message.error);
    const texts = parts.filter(p => p.type === 'text' && p.text?.trim()).map(p => p.text.trim());
    if (message.finish && !['tool-calls', 'unknown'].includes(message.finish) && message.time?.completed) {
      turn.finalTexts = texts; turn.complete = true;
    } else turn.updates += texts.length;
  }
  return result.filter(t => t.parts.length || t.reasoning || t.updates);
}

function contains(node, value) {
  if (typeof node.content === 'string' && node.content.trim() === value) return true;
  return (node.getChildren?.() ?? []).some(child => contains(child, value));
}

// Nếu không khớp được kết quả, giữ giao diện gốc thay vì ẩn nhầm câu trả lời.
export function visibleResultNodes(nodes, turn) {
  if (turn.error) return null;
  const keep = new Set();
  for (const text of turn.finalTexts) {
    const matches = nodes.filter(node => contains(node, text));
    if (!matches.length) return null;
    matches.forEach(node => keep.add(node));
  }
  return keep;
}
