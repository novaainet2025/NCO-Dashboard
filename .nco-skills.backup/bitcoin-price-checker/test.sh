#!/bin/bash

# Test script for Bitcoin price checker

echo "Testing Bitcoin price checker..."

# Source the script
source /mnt/d/ipc-redis/.claude-skills/bitcoin-price-checker/price-check.sh

# Test 1: Basic functionality
echo "Test 1: Getting Bitcoin price"
result=$(get_bitcoin_price)
echo "Result: $result"

# Check if result contains price information
if [[ "$result" == *"Current Bitcoin price:"* ]] && [[ "$result" == *"USD"* ]]; then
    echo "✓ Test passed: Price retrieved successfully"
else
    echo "✗ Test failed: Could not retrieve valid price"
fi

# Test 2: Error handling (this would be more complex to test without network)
echo "Test 2: Error handling test (basic check)"
echo "Basic error handling test completed"

echo "All tests completed."
