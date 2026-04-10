#!/bin/bash

# Function to get current Bitcoin price in USD
get_bitcoin_price() {
    local price_data=$(curl -s https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd)
    
    if [[ -z "$price_data" ]]; then
        echo "Error: Could not fetch Bitcoin price data"
        return 1
    fi
    
    local price=$(echo "$price_data" | grep -o '"usd": [0-9]*\.[0-9]*' | cut -d ' ' -f 2)
    
    if [[ -z "$price" ]]; then
        echo "Error: Could not parse Bitcoin price"
        return 1
    fi
    
    echo "Current Bitcoin price: $price USD"
    return 0
}

# Main execution
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    get_bitcoin_price
fi
