#include <algorithm>
#include <iostream>
#include <numeric>
#include <vector>

int main() {
    int plain, cocoa, orders;
    std::cin >> plain >> cocoa >> orders;
    std::vector<int> sizes;
    const int common = std::gcd(plain, cocoa);
    for (int size = 1; size * size <= common; ++size) {
        if (common % size != 0) continue;
        sizes.push_back(size);
        const int partner = common / size;
        if (partner != size) {
            sizes.push_back(partner);
        }
    }
    std::sort(sizes.begin(), sizes.end());
    while (orders-- > 0) {
        int low, high;
        std::cin >> low >> high;
        auto pos = std::upper_bound(sizes.begin(), sizes.end(), high);
        int best = -1;
        if (pos != sizes.begin() && *--pos >= low) best = *pos;
        std::cout << best << '\n';
    }
}
