#!/bin/bash
# 停止所有服务

echo "🛑 正在停止所有服务..."

for port in 37251 37252; do
  pid=$(lsof -ti:"$port" 2>/dev/null)
  if [ -n "$pid" ]; then
    kill -9 "$pid" 2>/dev/null
    echo "   ✅ 端口 $port (PID $pid) 已停止"
  else
    echo "   ℹ️  端口 $port 未运行"
  fi
done

echo "✅ 所有服务已停止"
