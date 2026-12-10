// PricePulse Interactive Price History Canvas Chart Engine
class PriceHistoryChart {
  constructor(canvasElement, options = {}) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.data = [];
    this.currencySymbol = options.currencySymbol || '$';
    this.currencyRate = options.currencyRate || 1;
    this.isDark = options.isDark !== undefined ? options.isDark : true;
    this.hoverIndex = -1;
    this.hoverPos = null;

    this.initEvents();
  }

  setData(dataPoints, currencySymbol = '$', currencyRate = 1, isDark = true) {
    this.data = dataPoints || [];
    this.currencySymbol = currencySymbol;
    this.currencyRate = currencyRate;
    this.isDark = isDark;
    this.hoverIndex = -1;
    this.hoverPos = null;
    this.render();
  }

  initEvents() {
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this.handleHover(x, y);
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoverIndex = -1;
      this.hoverPos = null;
      this.render();
    });
  }

  handleHover(mouseX, mouseY) {
    if (!this.data || this.data.length === 0 || !this.points) return;
    let closestIndex = -1;
    let minDistance = Infinity;

    this.points.forEach((pt, idx) => {
      const dist = Math.abs(pt.x - mouseX);
      if (dist < minDistance) {
        minDistance = dist;
        closestIndex = idx;
      }
    });

    if (closestIndex !== -1 && minDistance < 40) {
      this.hoverIndex = closestIndex;
      this.hoverPos = { x: mouseX, y: mouseY };
    } else {
      this.hoverIndex = -1;
      this.hoverPos = null;
    }
    this.render();
  }

  render() {
    if (!this.canvas || !this.ctx) return;
    const canvas = this.canvas;
    const ctx = this.ctx;

    // Handle high DPI
    const dpr = window.devicePixelRatio || 1;
    const displayWidth = canvas.parentElement ? canvas.parentElement.clientWidth : 600;
    const displayHeight = 260;

    canvas.width = displayWidth * dpr;
    canvas.height = displayHeight * dpr;
    canvas.style.width = `${displayWidth}px`;
    canvas.style.height = `${displayHeight}px`;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Color tokens based on theme
    const bgGridColor = this.isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.06)';
    const textLabelColor = this.isDark ? '#94a3b8' : '#64748b';
    const primaryLineColor = '#10b981'; // vibrant emerald green
    const fillTop = this.isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.25)';
    const fillBottom = 'rgba(16, 185, 129, 0.0)';

    ctx.clearRect(0, 0, displayWidth, displayHeight);

    if (!this.data || this.data.length < 2) {
      ctx.fillStyle = textLabelColor;
      ctx.font = '14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No historical price data available', displayWidth / 2, displayHeight / 2);
      ctx.restore();
      return;
    }

    const padding = { top: 30, right: 35, bottom: 45, left: 65 };
    const chartWidth = displayWidth - padding.left - padding.right;
    const chartHeight = displayHeight - padding.top - padding.bottom;

    // Convert prices to current currency
    const prices = this.data.map(d => Math.round(d.price * this.currencyRate));
    const dates = this.data.map(d => d.date);

    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const avgPrice = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
    
    // Add 10% breathing room to y-axis bounds
    const range = (maxPrice - minPrice) || 10;
    const yMin = Math.max(0, Math.floor(minPrice - range * 0.15));
    const yMax = Math.ceil(maxPrice + range * 0.15);

    // Map data to x, y coordinates
    this.points = this.data.map((d, i) => {
      const x = padding.left + (i / (this.data.length - 1)) * chartWidth;
      const normalizedY = (prices[i] - yMin) / (yMax - yMin);
      const y = padding.top + (1 - normalizedY) * chartHeight;
      return { x, y, price: prices[i], date: dates[i] };
    });

    // Draw horizontal grid lines & Y labels (4 ticks)
    const ticks = 4;
    ctx.textAlign = 'right';
    ctx.font = '11px Inter, sans-serif';
    ctx.fillStyle = textLabelColor;

    for (let t = 0; t <= ticks; t++) {
      const val = Math.round(yMin + (t / ticks) * (yMax - yMin));
      const y = padding.top + (1 - (t / ticks)) * chartHeight;

      ctx.beginPath();
      ctx.strokeStyle = bgGridColor;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.moveTo(padding.left, y);
      ctx.lineTo(displayWidth - padding.right, y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillText(`${this.currencySymbol}${val.toLocaleString()}`, padding.left - 10, y + 4);
    }

    // Draw Average Reference Line
    const normAvgY = (avgPrice - yMin) / (yMax - yMin);
    const avgY = padding.top + (1 - normAvgY) * chartHeight;
    ctx.beginPath();
    ctx.strokeStyle = this.isDark ? 'rgba(245, 158, 11, 0.5)' : 'rgba(217, 119, 6, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.moveTo(padding.left, avgY);
    ctx.lineTo(displayWidth - padding.right, avgY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Average badge label
    ctx.fillStyle = this.isDark ? '#fbbf24' : '#d97706';
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Avg: ${this.currencySymbol}${avgPrice.toLocaleString()}`, displayWidth - padding.right - 80, avgY - 6);

    // Draw X-axis date labels
    ctx.textAlign = 'center';
    ctx.fillStyle = textLabelColor;
    this.points.forEach(pt => {
      ctx.fillText(pt.date, pt.x, displayHeight - 15);
    });

    // Create gradient fill area
    const gradient = ctx.createLinearGradient(0, padding.top, 0, displayHeight - padding.bottom);
    gradient.addColorStop(0, fillTop);
    gradient.addColorStop(1, fillBottom);

    // Draw Area under curve
    ctx.beginPath();
    ctx.moveTo(this.points[0].x, displayHeight - padding.bottom);
    ctx.lineTo(this.points[0].x, this.points[0].y);

    for (let i = 0; i < this.points.length - 1; i++) {
      const p0 = this.points[i];
      const p1 = this.points[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      ctx.bezierCurveTo(cpX, p0.y, cpX, p1.y, p1.x, p1.y);
    }

    ctx.lineTo(this.points[this.points.length - 1].x, displayHeight - padding.bottom);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Draw the main price line
    ctx.beginPath();
    ctx.strokeStyle = primaryLineColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(this.points[0].x, this.points[0].y);

    for (let i = 0; i < this.points.length - 1; i++) {
      const p0 = this.points[i];
      const p1 = this.points[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      ctx.bezierCurveTo(cpX, p0.y, cpX, p1.y, p1.x, p1.y);
    }
    ctx.stroke();

    // Draw Data Point Circles
    this.points.forEach((pt, idx) => {
      const isHovered = this.hoverIndex === idx;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isHovered ? 7 : 4, 0, Math.PI * 2);
      ctx.fillStyle = isHovered ? '#ffffff' : primaryLineColor;
      ctx.fill();
      ctx.strokeStyle = this.isDark ? '#0f172a' : '#ffffff';
      ctx.lineWidth = isHovered ? 3 : 2;
      ctx.stroke();
    });

    // Draw Hover Tooltip if point selected
    if (this.hoverIndex >= 0 && this.hoverIndex < this.points.length) {
      const pt = this.points[this.hoverIndex];

      // Vertical guide line
      ctx.beginPath();
      ctx.strokeStyle = this.isDark ? 'rgba(255, 255, 255, 0.4)' : 'rgba(0, 0, 0, 0.3)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.moveTo(pt.x, padding.top);
      ctx.lineTo(pt.x, displayHeight - padding.bottom);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tooltip Card
      const tooltipText = `${this.currencySymbol}${pt.price.toLocaleString()}`;
      const dateText = pt.date;
      ctx.font = 'bold 12px Inter, sans-serif';
      const textWidth = Math.max(ctx.measureText(tooltipText).width, ctx.measureText(dateText).width);
      const boxW = textWidth + 24;
      const boxH = 46;
      let boxX = pt.x - boxW / 2;
      let boxY = pt.y - boxH - 12;

      // Keep tooltip inside canvas bounds
      if (boxX < padding.left) boxX = padding.left;
      if (boxX + boxW > displayWidth - padding.right) boxX = displayWidth - padding.right - boxW;
      if (boxY < 10) boxY = pt.y + 12;

      // Box background
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = this.isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = this.isDark ? '#334155' : '#e2e8f0';
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Tooltip content
      ctx.textAlign = 'center';
      ctx.font = '10px Inter, sans-serif';
      ctx.fillStyle = textLabelColor;
      ctx.fillText(dateText, boxX + boxW / 2, boxY + 16);

      ctx.font = 'bold 13px Inter, sans-serif';
      ctx.fillStyle = primaryLineColor;
      ctx.fillText(tooltipText, boxX + boxW / 2, boxY + 34);
    }

    ctx.restore();
  }
}

window.PriceHistoryChart = PriceHistoryChart;
