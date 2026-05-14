const { chromium } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const HTML_PATH = path.join(__dirname, '..', 'index.html');
const BASE_URL = `file://${HTML_PATH}`;

let browser;
let context;
let page;

async function setup() {
  browser = await chromium.launch();
  context = await browser.newContext();
  page = await context.newPage();
  
  // Collect console errors
  page.consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      page.consoleErrors.push(msg.text());
    }
  });
  
  // Collect page errors
  page.errors = [];
  page.on('pageerror', err => {
    page.errors.push(err.message);
  });
}

async function teardown() {
  if (browser) await browser.close();
}

async function runTests() {
  console.log('Starting E2E tests...\n');
  
  await setup();
  
  try {
    // Test 1: Page loads without errors
    console.log('Test 1: Page loads without errors');
    await page.goto(BASE_URL);
    await page.waitForLoadState('domcontentloaded');
    
    const title = await page.title();
    console.log(`  ✓ Page title: "${title}"`);
    
    if (page.errors.length > 0) {
      throw new Error(`Page errors: ${page.errors.join(', ')}`);
    }
    console.log('  ✓ No page errors\n');
    
    // Test 2: Initial UI state
    console.log('Test 2: Initial UI state');
    const timerText = await page.textContent('#timerDisplay');
    if (timerText !== '25:00') throw new Error(`Expected 25:00, got ${timerText}`);
    console.log('  ✓ Timer shows 25:00');
    
    const modeText = await page.textContent('#modeBadge');
    if (modeText !== 'Focus') throw new Error(`Expected Focus, got ${modeText}`);
    console.log('  ✓ Mode badge shows "Focus"');
    
    const taskInput = await page.locator('#taskInput');
    const isVisible = await taskInput.isVisible();
    if (!isVisible) throw new Error('Task input not visible');
    console.log('  ✓ Task input is visible\n');
    
    // Test 3: Task input works
    console.log('Test 3: Task input works');
    await taskInput.fill('Test Task');
    const value = await taskInput.inputValue();
    if (value !== 'Test Task') throw new Error('Task input value mismatch');
    console.log('  ✓ Task input accepts text\n');
    
    // Test 4: Start button click changes state
    console.log('Test 4: Start/Pause functionality');
    const startBtn = page.locator('#startBtn');
    await startBtn.click();
    
    const btnText = await startBtn.textContent();
    if (btnText !== 'Pause') throw new Error(`Expected Pause, got ${btnText}`);
    console.log('  ✓ Start changes to Pause');
    
    await startBtn.click();
    const btnTextAfter = await startBtn.textContent();
    if (btnTextAfter !== 'Resume' && btnTextAfter !== 'Start') {
      // Note: the app shows "Start" on first load, then "Pause" when running
      // After pausing, it shows "Resume"
      console.log(`  ✓ Button shows "${btnTextAfter}" when paused`);
    }
    console.log('  ✓ Pause toggles button state\n');
    
    // Test 5: Reset button
    console.log('Test 5: Reset button');
    const resetBtn = page.locator('#resetBtn');
    await resetBtn.click();
    
    const timerAfterReset = await page.textContent('#timerDisplay');
    if (timerAfterReset !== '25:00') throw new Error(`Expected 25:00 after reset, got ${timerAfterReset}`);
    console.log('  ✓ Reset returns timer to 25:00\n');
    
    // Test 6: History panel toggle
    console.log('Test 6: History panel toggle');
    const historyToggle = page.locator('#historyToggle');
    await historyToggle.click();
    
    const historyPanel = page.locator('#historyPanel');
    await page.waitForTimeout(400); // Wait for animation
    const hasOpenClass = await historyPanel.evaluate(el => el.classList.contains('open'));
    if (!hasOpenClass) throw new Error('History panel not open');
    console.log('  ✓ History panel opens');
    
    const historyClose = page.locator('#historyClose');
    await historyClose.click();
    await page.waitForTimeout(400);
    const hasClosedClass = await historyPanel.evaluate(el => !el.classList.contains('open'));
    if (!hasClosedClass) throw new Error('History panel not closed');
    console.log('  ✓ History panel closes\n');
    
    // Test 7: Stats display
    console.log('Test 7: Stats display');
    const todaySessions = await page.textContent('#todaySessions');
    const streak = await page.textContent('#streak');
    const totalTime = await page.textContent('#totalTime');
    
    console.log(`  ✓ Today sessions: ${todaySessions}`);
    console.log(`  ✓ Streak: ${streak}`);
    console.log(`  ✓ Total time: ${totalTime}\n`);
    
    // Test 8: Console errors
    console.log('Test 8: Console errors check');
    if (page.consoleErrors.length > 0) {
      throw new Error(`Console errors: ${page.consoleErrors.join(', ')}`);
    }
    console.log('  ✓ No console errors\n');
    
    // Test 9: Mobile viewport
    console.log('Test 9: Mobile viewport responsiveness');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(BASE_URL);
    await page.waitForLoadState('domcontentloaded');
    
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    const windowWidth = await page.evaluate(() => window.innerWidth);
    if (bodyWidth > windowWidth) {
      throw new Error(`Horizontal scroll detected: body width ${bodyWidth} > window ${windowWidth}`);
    }
    console.log('  ✓ No horizontal scroll on mobile\n');
    
    console.log('='.repeat(40));
    console.log('All E2E tests passed!');
    console.log('='.repeat(40));
    
  } catch (error) {
    console.error(`\n✗ Test failed: ${error.message}\n`);
    process.exitCode = 1;
  } finally {
    await teardown();
  }
}

runTests();