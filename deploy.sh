echo "🚀 NeighbourLink Backend Deployment Script"

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if running as root
if [ "$EUID" -ne 0 ]; then 
    echo -e "${RED}Please run as root (use sudo)${NC}"
    exit 1
fi

# Variables
APP_DIR="/var/www/neighbourlink-backend"
DOMAIN="your_domain.com"
EMAIL="your_email@example.com"

echo "📁 Creating application directory..."
mkdir -p $APP_DIR
mkdir -p $APP_